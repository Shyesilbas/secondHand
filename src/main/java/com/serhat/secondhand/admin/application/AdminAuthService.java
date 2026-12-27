package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.core.util.Hashing;
import com.serhat.secondhand.admin.dto.AdminLoginRequest;
import com.serhat.secondhand.admin.dto.AdminProfileDto;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.admin.entity.AdminAvailability;
import com.serhat.secondhand.admin.entity.AdminStatus;
import com.serhat.secondhand.admin.entity.AdminToken;
import com.serhat.secondhand.admin.repository.AdminAccountRepository;
import com.serhat.secondhand.admin.repository.AdminTokenRepository;
import com.serhat.secondhand.auth.application.AccessRevocationService;
import com.serhat.secondhand.auth.application.LoginAttemptService;
import com.serhat.secondhand.auth.domain.entity.enums.TokenStatus;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.admin.exception.AdminRefreshTokenException;
import com.serhat.secondhand.admin.util.AdminErrorCodes;
import com.serhat.secondhand.core.jwt.JwtUtils;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class AdminAuthService {

    private final AdminAccountRepository adminAccountRepository;
    private final AdminTokenRepository adminTokenRepository;
    private final AdminAccountService adminAccountService;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtils jwtUtils;
    private final LoginAttemptService loginAttemptService;
    private final AccessRevocationService accessRevocationService;

    public record AdminAuthTokens(AdminProfileDto profile, String accessToken, String refreshToken) {}

    @Transactional
    public AdminAuthTokens login(AdminLoginRequest request, String clientIp) {
        String identifier = request.identifier().trim();
        String throttleKey = "admin:" + identifier.toLowerCase();
        if (loginAttemptService.isBlocked(throttleKey, clientIp)) {
            throw new BusinessException(AdminErrorCodes.ADMIN_LOGIN_LOCKED);
        }

        AdminAccount admin = identifier.contains("@")
                ? adminAccountRepository.findByEmailIgnoreCase(identifier).orElse(null)
                : adminAccountRepository.findByAdminNoIgnoreCase(identifier).orElse(null);

        if (admin == null || !passwordEncoder.matches(request.password(), admin.getPasswordHash())) {
            loginAttemptService.loginFailed(throttleKey, clientIp);
            throw new BusinessException(AdminErrorCodes.INVALID_ADMIN_CREDENTIALS);
        }

        if (admin.getStatus() != AdminStatus.ACTIVE) {
            throw new BusinessException(AdminErrorCodes.ADMIN_ACCOUNT_SUSPENDED);
        }

        loginAttemptService.loginSucceeded(throttleKey, clientIp);
        admin.setLastLoginAt(LocalDateTime.now());
        adminAccountRepository.save(admin);

        return issueTokens(admin, UUID.randomUUID().toString());
    }

    // The family revocation and the EXPIRED status must survive the exception that rejects the request.
    @Transactional(noRollbackFor = AdminRefreshTokenException.class)
    public AdminAuthTokens refresh(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw new BusinessException(AdminErrorCodes.ADMIN_REFRESH_TOKEN_MISSING);
        }
        String hash = Hashing.sha256Hex(rawRefreshToken);
        AdminToken stored = adminTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> new BusinessException(AdminErrorCodes.ADMIN_REFRESH_TOKEN_INVALID));

        if (stored.getTokenStatus() != TokenStatus.ACTIVE) {
            // Replay theft detection: revoke the entire admin token family immediately
            adminTokenRepository.revokeFamily(stored.getFamilyId(), TokenStatus.ACTIVE, TokenStatus.REVOKED);
            accessRevocationService.revokeAllAdminAccess(stored.getAdmin().getId());
            throw new AdminRefreshTokenException(AdminErrorCodes.ADMIN_REFRESH_TOKEN_REVOKED);
        }

        if (stored.getExpiresAt().isBefore(LocalDateTime.now())) {
            stored.setTokenStatus(TokenStatus.EXPIRED);
            adminTokenRepository.save(stored);
            throw new AdminRefreshTokenException(AdminErrorCodes.ADMIN_REFRESH_TOKEN_EXPIRED);
        }

        AdminAccount admin = stored.getAdmin();
        if (admin.getStatus() != AdminStatus.ACTIVE) {
            throw new BusinessException(AdminErrorCodes.ADMIN_ACCOUNT_SUSPENDED);
        }

        // Two concurrent refreshes with the same token both pass the checks above; only one may rotate.
        // The loser is rejected without revoking the family: two tabs of the same admin can race.
        if (adminTokenRepository.revokeIfActive(stored.getId(), TokenStatus.ACTIVE, TokenStatus.REVOKED) == 0) {
            log.warn("Concurrent admin refresh rejected for admin id {}: token already rotated", admin.getId());
            throw new AdminRefreshTokenException(AdminErrorCodes.ADMIN_REFRESH_TOKEN_REVOKED);
        }

        return issueTokens(admin, stored.getFamilyId());
    }

    @Transactional
    public void logout(Long adminId, String rawRefreshToken, String rawAccessToken) {
        if (rawRefreshToken != null && !rawRefreshToken.isBlank()) {
            adminTokenRepository.findByTokenHash(Hashing.sha256Hex(rawRefreshToken)).ifPresent(token -> {
                token.setTokenStatus(TokenStatus.REVOKED);
                adminTokenRepository.save(token);
            });
        }
        accessRevocationService.revokeAccessToken(rawAccessToken);
        // A logged-out admin cannot work routed tasks: hand them back to the pool.
        adminAccountService.updateAvailability(adminId, AdminAvailability.AWAY);
    }

    @Transactional(readOnly = true)
    public AdminProfileDto getMe(Long adminId) {
        return adminAccountService.getProfileWithMetrics(adminId);
    }

    private AdminAuthTokens issueTokens(AdminAccount admin, String familyId) {
        String accessToken = jwtUtils.generateAdminAccessToken(admin);
        String refreshToken = jwtUtils.generateAdminRefreshToken(admin);
        LocalDateTime expiresAt = LocalDateTime.now().plusNanos(jwtUtils.getRefreshTokenExpiration() * 1_000_000L);

        AdminToken tokenRow = AdminToken.builder()
                .admin(admin)
                .tokenHash(Hashing.sha256Hex(refreshToken))
                .familyId(familyId)
                .tokenStatus(TokenStatus.ACTIVE)
                .expiresAt(expiresAt)
                .build();
        adminTokenRepository.save(tokenRow);

        return new AdminAuthTokens(adminAccountService.toProfileWithMetrics(admin), accessToken, refreshToken);
    }
}
