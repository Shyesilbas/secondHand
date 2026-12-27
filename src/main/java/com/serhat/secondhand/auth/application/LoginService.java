package com.serhat.secondhand.auth.application;

import com.serhat.secondhand.auth.domain.dto.request.LoginRequest;
import com.serhat.secondhand.auth.domain.dto.response.AuthMessageResponse;
import com.serhat.secondhand.auth.domain.dto.response.LoginResponse;
import com.serhat.secondhand.auth.domain.entity.Token;
import com.serhat.secondhand.auth.domain.exception.AccountNotActiveException;
import com.serhat.secondhand.auth.domain.exception.InvalidRefreshTokenException;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.core.jwt.JwtUtils;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.entity.enums.AccountStatus;
import com.serhat.secondhand.user.domain.exception.UserAlreadyLoggedOutException;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
@Slf4j
public class LoginService {

    private final AuthenticationManager authenticationManager;
    private final UserService userService;
    private final TokenService tokenService;
    private final AccessRevocationService accessRevocationService;
    private final JwtUtils jwtUtils;
    private final LoginAttemptService loginAttemptService;
    private final SessionIssuer sessionIssuer;

    public LoginResponse login(LoginRequest request, String clientIp) {
        log.info("Login attempt received");

        if (loginAttemptService.isBlocked(request.email(), clientIp)) {
            throw new BusinessException("Too many login attempts. Please try again later.", HttpStatus.TOO_MANY_REQUESTS, "ACCOUNT_LOCKED");
        }

        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.email(), request.password())
            );
        } catch (BadCredentialsException e) {
            loginAttemptService.loginFailed(request.email(), clientIp);
            throw new BadCredentialsException("Invalid username or password.");
        }

        User user = userService.findByEmail(request.email())
                .orElseThrow(() -> new BadCredentialsException("Invalid username or password."));

        if (!user.getAccountStatus().equals(AccountStatus.ACTIVE)) {
            throw AccountNotActiveException.withStatus(user.getAccountStatus());
        }

        loginAttemptService.loginSucceeded(request.email(), clientIp);

        user.setLastLoginDate(LocalDateTime.now());
        userService.update(user);

        SessionIssuer.SessionTokens tokens = sessionIssuer.start(user, request.rememberMe());

        log.info("User logged in successfully: userId={}", user.getId());
        return new LoginResponse("Login success", user.getId(), user.getEmail(), tokens.accessToken(), tokens.refreshToken(), request.rememberMe()).withPlan(user);
    }

    public String logoutToken(String username, String refreshToken) {
        log.info("Logout request received");

        User user = userService.findByEmail(username)
                .orElseThrow(UserAlreadyLoggedOutException::defaultMessage);

        if (refreshToken != null) {
            tokenService.revokeToken(refreshToken);
        }

        log.info("User logged out successfully: userId={}", user.getId());
        return "Logout successful";
    }

    // Token yeniden kullanımında aile iptali, ardından fırlatılan InvalidRefreshTokenException
    // transaction'ı geri almasın diye noRollbackFor ile commit edilir.
    @Transactional(noRollbackFor = InvalidRefreshTokenException.class)
    public LoginResponse refreshToken(String refreshTokenValue) {
        log.info("Token refresh request");

        if (refreshTokenValue == null || refreshTokenValue.trim().isEmpty()) {
            throw InvalidRefreshTokenException.notFound();
        }

        jwtUtils.extractRefreshTokenSubject(refreshTokenValue);
        Token oldRefreshToken = tokenService.findByToken(refreshTokenValue)
                .orElseThrow(InvalidRefreshTokenException::invalid);

        // The account comes from the stored row, never from the token's email: an email can be changed
        // and later taken by someone else, and an old token would then open that person's account.
        // isTokenValid also rejects a token whose email is no longer the account's email.
        User user = oldRefreshToken.getUser();
        if (!jwtUtils.isTokenValid(refreshTokenValue, user)) {
            log.warn("Refresh rejected for userId {}: token was issued for another email", user.getId());
            throw InvalidRefreshTokenException.invalid();
        }

        if (!tokenService.isTokenValid(refreshTokenValue)) {
            if (oldRefreshToken.getFamilyId() != null) {
                log.warn("Security Alert: Token reuse detected for userId {}. Revoking token family.", user.getId());
                tokenService.revokeTokenFamily(oldRefreshToken.getFamilyId());
            }
            throw InvalidRefreshTokenException.revoked();
        }

        // Engellenen veya kapatılan hesap, geçerli refresh token'ıyla yeni access token alamaz.
        if (user.getAccountStatus() != AccountStatus.ACTIVE) {
            log.warn("Token refresh rejected for non-active account userId {} (status: {})", user.getId(), user.getAccountStatus());
            throw AccountNotActiveException.withStatus(user.getAccountStatus());
        }

        // Two concurrent refreshes with the same token both pass the checks above; only the one that
        // wins this conditional update may rotate. The loser is rejected without revoking the family,
        // since a legitimate client (two tabs) can race itself.
        if (!tokenService.claimForRotation(oldRefreshToken)) {
            log.warn("Concurrent refresh rejected for userId {}: token already rotated", user.getId());
            throw InvalidRefreshTokenException.revoked();
        }

        SessionIssuer.SessionTokens tokens = sessionIssuer.rotate(user, oldRefreshToken);

        log.info("Tokens rotated successfully for userId: {}", user.getId());
        return new LoginResponse("Refresh successful", user.getId(), user.getEmail(), tokens.accessToken(), tokens.refreshToken(), oldRefreshToken.isRememberMe()).withPlan(user);
    }

    public AuthMessageResponse logout(Authentication authentication, String refreshToken) {
        String username = null;
        if (authentication != null && authentication.getPrincipal() instanceof UserDetails) {
            username = ((UserDetails) authentication.getPrincipal()).getUsername();
        } else if (authentication != null && authentication.getPrincipal() instanceof String) {
            username = (String) authentication.getPrincipal();
        }

        if (username != null) {
            log.info("Processing logout request");

            logoutToken(username, refreshToken);
            log.info("Logout completed");
            return AuthMessageResponse.of("Successfully logged out");
        }

        throw new BusinessException("User information not found", HttpStatus.BAD_REQUEST, "USER_NOT_FOUND");
    }

    public AuthMessageResponse revokeAllSessions(Authentication authentication, HttpServletRequest request) {
        String username = null;
        if (authentication != null && authentication.getPrincipal() instanceof UserDetails) {
            username = ((UserDetails) authentication.getPrincipal()).getUsername();
        } else if (authentication != null && authentication.getPrincipal() instanceof String) {
            username = (String) authentication.getPrincipal();
        }

        if (username != null) {
            log.info("Revoking all sessions request received");

            User user = userService.findByEmail(username)
                    .orElseThrow(() -> new BusinessException("User finding failed", HttpStatus.BAD_REQUEST, "USER_NOT_FOUND"));

            accessRevocationService.revokeAllAccess(user);

            log.info("All sessions revoked for userId: {}", user.getId());
            return AuthMessageResponse.of("All sessions have been revoked. Please log in again.");
        }

        throw new BusinessException("User information not found", HttpStatus.BAD_REQUEST, "USER_NOT_FOUND");
    }
}
