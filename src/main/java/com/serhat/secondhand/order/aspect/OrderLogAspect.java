package com.serhat.secondhand.order.aspect;

import com.serhat.secondhand.core.security.AuthenticatedUser;
import com.serhat.secondhand.order.application.OrderLogService;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import org.aspectj.lang.JoinPoint;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.annotation.Before;
import org.aspectj.lang.annotation.Pointcut;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.util.stream.IntStream;

@Aspect
@Component
@RequiredArgsConstructor
public class OrderLogAspect {

    private final OrderLogService orderLog;

    @Pointcut("execution(* com.serhat.secondhand.order.api.OrderController.*(..))")
    public void orderControllerMethods() {}

    @Before("orderControllerMethods()")
    public void logOrderApiCall(JoinPoint joinPoint) {
        String methodName = joinPoint.getSignature().getName();
        Long userId = getCurrentUserId();

        if (isMutation(methodName)) {
            Long orderId = findOrderIdInArgs(joinPoint);
            orderLog.logApiMutation(methodName, orderId, userId);
        } else {
            orderLog.logApiRequest(methodName, userId);
        }
    }

    private boolean isMutation(String methodName) {
        return methodName.startsWith("checkout") ||
               methodName.startsWith("cancel") ||
               methodName.startsWith("refund") ||
               methodName.startsWith("complete") ||
               methodName.startsWith("update");
    }

    private Long getCurrentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null) {
            Object principal = auth.getPrincipal();
            if (principal instanceof AuthenticatedUser authUser) {
                return authUser.id();
            }
            if (principal instanceof User user) {
                return user.getId();
            }
        }
        return null;
    }

    private Long findOrderIdInArgs(JoinPoint joinPoint) {
        Object[] args = joinPoint.getArgs();
        return IntStream.range(0, args.length)
                .filter(i -> args[i] instanceof Long)
                .mapToObj(i -> (Long) args[i])
                .findFirst()
                .orElse(null);
    }
}
