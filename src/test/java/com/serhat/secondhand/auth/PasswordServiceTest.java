package com.serhat.secondhand.auth;

import com.serhat.secondhand.auth.application.PasswordService;
import com.serhat.secondhand.auth.application.AccessRevocationService;
import com.serhat.secondhand.auth.domain.dto.request.ChangePasswordRequest;
import com.serhat.secondhand.auth.domain.dto.request.ForgotPasswordRequest;
import com.serhat.secondhand.auth.domain.dto.request.ResetPasswordRequest;
import com.serhat.secondhand.auth.util.AuthErrorCodes;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.core.verification.CodeType;
import com.serhat.secondhand.core.verification.VerificationService;
import com.serhat.secondhand.core.verification.Verification;
import com.serhat.secondhand.testsupport.RecordingTransactions;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.user.application.UserNotificationService;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.entity.enums.AccountStatus;
import com.serhat.secondhand.core.redis.ExpiringCounter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class PasswordServiceTest {

    private final UserService userService = mock(UserService.class);
    private final VerificationService verificationService = mock(VerificationService.class);
    private final PasswordEncoder encoder = mock(PasswordEncoder.class);
    private final UserNotificationService notificationService = mock(UserNotificationService.class);
    private final ExpiringCounter counter = mock(ExpiringCounter.class);
    private final AccessRevocationService accessRevocation = mock(AccessRevocationService.class);
    private PasswordService service;

    @BeforeEach
    void setUp() {
        service = new PasswordService(userService, accessRevocation, encoder,
                verificationService, notificationService, counter);
    }

    @Test
    void resetPassword_withNoAttemptsLeft_rejectsEvenWithCorrectCode() {
        User user = new User();
        user.setAccountStatus(AccountStatus.ACTIVE);
        when(userService.findByEmail("a@b.com")).thenReturn(Result.success(user));
        Verification verification = new Verification();
        verification.setCode("123456");
        verification.setVerificationAttemptLeft(0);
        when(verificationService.findLatestActiveVerification(user, CodeType.PASSWORD_RESET))
                .thenReturn(Optional.of(verification));

        Result<String> result = service.resetPassword(new ResetPasswordRequest("a@b.com", "123456", "NewPass123!", "NewPass123!"));

        assertThat(result.isError()).isTrue();
        assertThat(result.getErrorCode()).isEqualTo(AuthErrorCodes.INVALID_OR_EXPIRED_RESET_CODE.getCode());
        verify(userService, never()).update(any());
        verify(verificationService, never()).markVerificationAsUsed(any());
        verify(encoder, never()).encode(any());
    }

    @Test
    void resetPassword_unknownEmail_returnsSameErrorAsWrongCode() {
        when(userService.findByEmail("nobody@b.com")).thenReturn(Result.error("not found", "USER_NOT_FOUND"));

        Result<String> result = service.resetPassword(new ResetPasswordRequest("nobody@b.com", "123456", "NewPass123!", "NewPass123!"));

        assertThat(result.isError()).isTrue();
        assertThat(result.getErrorCode()).isEqualTo(AuthErrorCodes.INVALID_OR_EXPIRED_RESET_CODE.getCode());
    }

    @Test
    void forgotPassword_overLimit_returnsGenericSuccessWithoutSendingCode() {
        when(counter.increment(anyString(), any(java.time.Duration.class))).thenReturn(4L);

        Result<String> result = service.forgotPassword(new ForgotPasswordRequest("a@b.com"));

        assertThat(result.isSuccess()).isTrue();
        verifyNoInteractions(userService, notificationService);
        verify(verificationService, never()).generateVerification(any(), any(), any());
    }

    @Test
    void forgotPassword_firstRequest_setsWindowAndSendsCode() {
        when(counter.increment(anyString(), any(java.time.Duration.class))).thenReturn(1L);
        User user = new User();
        user.setAccountStatus(AccountStatus.ACTIVE);
        when(userService.findOptionalByEmail("a@b.com")).thenReturn(Optional.of(user));
        when(verificationService.generateCode()).thenReturn("654321");

        Result<String> result = service.forgotPassword(new ForgotPasswordRequest("a@b.com"));

        assertThat(result.isSuccess()).isTrue();
        // One atomic call sets the count and the one-hour window; a separate EXPIRE could be lost.
        verify(counter).increment(anyString(), eq(java.time.Duration.ofHours(1)));
        verify(notificationService).sendPasswordResetCodeNotification(user, "654321");
    }

    /** Revoking refresh tokens alone would leave a stolen access token usable until it expires. */
    @Test
    void changingThePasswordCutsOffIssuedAccessTokens() {
        User user = activeUserWithPassword("old-hash");
        Authentication authentication = mock(Authentication.class);
        when(userService.getAuthenticatedUser(authentication)).thenReturn(user);
        when(encoder.matches("OldPass123!", "old-hash")).thenReturn(true);

        Result<String> result = service.changePassword(new ChangePasswordRequest("OldPass123!", "NewPass123!"), authentication);

        assertThat(result.isSuccess()).isTrue();
        verify(accessRevocation).revokeAllAccess(user);
    }

    @Test
    void resettingThePasswordCutsOffIssuedAccessTokens() {
        User user = activeUserWithPassword("old-hash");
        when(userService.findByEmail("a@b.com")).thenReturn(Result.success(user));
        Verification verification = new Verification();
        verification.setCode("123456");
        verification.setVerificationAttemptLeft(3);
        when(verificationService.findLatestActiveVerification(user, CodeType.PASSWORD_RESET))
                .thenReturn(Optional.of(verification));

        Result<String> result = service.resetPassword(new ResetPasswordRequest("a@b.com", "123456", "NewPass123!", "NewPass123!"));

        assertThat(result.isSuccess()).isTrue();
        verify(accessRevocation).revokeAllAccess(user);
    }

    private static User activeUserWithPassword(String hash) {
        User user = new User();
        user.setAccountStatus(AccountStatus.ACTIVE);
        user.setPassword(hash);
        return user;
    }

    /** Rolling this back would give an attacker unlimited guesses at the reset code. */
    @Test
    void wrongResetCode_commitsTheUsedAttempt() {
        User user = activeUserWithPassword("old-hash");
        when(userService.findByEmail("a@b.com")).thenReturn(Result.success(user));
        Verification verification = new Verification();
        verification.setCode("123456");
        verification.setVerificationAttemptLeft(3);
        when(verificationService.findLatestActiveVerification(user, CodeType.PASSWORD_RESET))
                .thenReturn(Optional.of(verification));
        RecordingTransactions transactions = new RecordingTransactions();

        Result<String> result = transactions.proxy(service)
                .resetPassword(new ResetPasswordRequest("a@b.com", "000000", "NewPass123!", "NewPass123!"));

        assertThat(result.getErrorCode()).isEqualTo(AuthErrorCodes.INVALID_OR_EXPIRED_RESET_CODE.getCode());
        verify(verificationService).decrementVerificationAttempts(verification);
        assertThat(transactions.commits()).isEqualTo(1);
        assertThat(transactions.rollbacks()).isZero();
    }
}
