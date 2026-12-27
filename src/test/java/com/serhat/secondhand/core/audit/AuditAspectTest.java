package com.serhat.secondhand.core.audit;

import com.serhat.secondhand.core.audit.aspect.AuditAspect;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.user.domain.entity.User;
import org.aspectj.lang.ProceedingJoinPoint;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AuditAspectTest {

    private final AuditLogService auditLogService = mock(AuditLogService.class);
    private final ProceedingJoinPoint call = mock(ProceedingJoinPoint.class);
    private final AuditAspect aspect = new AuditAspect(auditLogService);

    @BeforeEach
    void signIn() {
        User user = User.builder().id(42L).email("a@b.c").build();
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, List.of()));
    }

    @AfterEach
    void signOut() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void passwordChangeRejectedWithAResultError_isRecordedAsFailure() throws Throwable {
        Result<String> rejected = Result.error("Current password is incorrect", "INCORRECT_CURRENT_PASSWORD");
        when(call.proceed()).thenReturn(rejected);

        assertThat(aspect.auditPasswordChange(call)).isSameAs(rejected);

        verify(auditLogService).logPasswordChange("a@b.c", 42L, "unknown", "unknown", false, "Current password is incorrect");
    }

    @Test
    void passwordChange_isRecordedAsSuccessWithTheUserId() throws Throwable {
        when(call.proceed()).thenReturn(Result.success("ok"));

        aspect.auditPasswordChange(call);

        verify(auditLogService).logPasswordChange("a@b.c", 42L, "unknown", "unknown", true, null);
    }

    @Test
    void passwordChangeThatThrows_isRecordedAsFailure() throws Throwable {
        when(call.proceed()).thenThrow(new IllegalStateException("boom"));

        assertThatThrownBy(() -> aspect.auditPasswordChange(call)).hasMessage("boom");

        verify(auditLogService).logPasswordChange("a@b.c", 42L, "unknown", "unknown", false, "boom");
    }

    @Test
    void logout_isRecordedWithTheUserId() throws Throwable {
        aspect.auditLogout(call);

        verify(auditLogService).logLogout("a@b.c", 42L, "unknown", "unknown");
    }
}
