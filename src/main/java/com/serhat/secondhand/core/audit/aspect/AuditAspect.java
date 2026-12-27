package com.serhat.secondhand.core.audit.aspect;

import com.serhat.secondhand.auth.domain.dto.request.LoginRequest;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import com.serhat.secondhand.user.domain.entity.User;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * Writes login, logout and password changes to the audit log. A call fails either by throwing or by
 * returning a {@link Result} error; both are recorded as failures.
 */
@Aspect
@Component
@RequiredArgsConstructor
@Slf4j
public class AuditAspect {

    private static final String UNKNOWN = "unknown";

    private final AuditLogService auditLogService;

    private record Client(String ipAddress, String userAgent) {}

    private record Actor(String email, Long userId) {}

    @Around("execution(* com.serhat.secondhand.auth.application.LoginService.login(..))")
    public Object auditLogin(ProceedingJoinPoint joinPoint) throws Throwable {
        String email = joinPoint.getArgs()[0] instanceof LoginRequest request ? request.email() : null;
        Client client = currentClient();
        String error = null;
        boolean success = false;
        try {
            Object result = joinPoint.proceed();
            success = true;
            return result;
        } catch (Exception e) {
            error = e.getMessage();
            throw e;
        } finally {
            auditLogService.logLogin(email, client.ipAddress(), client.userAgent(), success, error);
        }
    }

    @Around("execution(* com.serhat.secondhand.auth.application.LoginService.logout(..))")
    public Object auditLogout(ProceedingJoinPoint joinPoint) throws Throwable {
        Actor actor = currentActor();
        Client client = currentClient();
        try {
            return joinPoint.proceed();
        } finally {
            auditLogService.logLogout(actor.email(), actor.userId(), client.ipAddress(), client.userAgent());
        }
    }

    @Around("execution(* com.serhat.secondhand.auth.application.PasswordService.changePassword(..))")
    public Object auditPasswordChange(ProceedingJoinPoint joinPoint) throws Throwable {
        Actor actor = currentActor();
        Client client = currentClient();
        String error = null;
        boolean success = false;
        try {
            Object result = joinPoint.proceed();
            if (result instanceof Result<?> outcome && outcome.isError()) {
                error = outcome.getMessage();
            } else {
                success = true;
            }
            return result;
        } catch (Exception e) {
            error = e.getMessage();
            throw e;
        } finally {
            auditLogService.logPasswordChange(actor.email(), actor.userId(),
                    client.ipAddress(), client.userAgent(), success, error);
        }
    }

    private Actor currentActor() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null) {
            return new Actor(null, null);
        }
        Object principal = authentication.getPrincipal();
        Long userId = null;
        if (principal instanceof AuthenticatedUser authUser) {
            userId = authUser.id();
        } else if (principal instanceof User user) {
            userId = user.getId();
        }
        return new Actor(authentication.getName(), userId);
    }

    private Client currentClient() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes) {
            HttpServletRequest request = attributes.getRequest();
            return new Client(auditLogService.getClientIpAddress(request), auditLogService.getClientUserAgent(request));
        }
        return new Client(UNKNOWN, UNKNOWN);
    }
}
