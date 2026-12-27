package com.serhat.secondhand.admin.util;

import com.serhat.secondhand.core.exception.ErrorCode;
import lombok.Getter;
import org.springframework.http.HttpStatus;

@Getter
public enum AdminErrorCodes implements ErrorCode {
    ADMIN_NOT_FOUND("ADMIN_NOT_FOUND", "Admin account not found", HttpStatus.NOT_FOUND),
    ADMIN_EMAIL_EXISTS("ADMIN_EMAIL_EXISTS", "Admin email already exists", HttpStatus.CONFLICT),
    ADMIN_ACCOUNT_SUSPENDED("ADMIN_ACCOUNT_SUSPENDED", "Admin account is suspended", HttpStatus.FORBIDDEN),
    ADMIN_SELF_ACTION_FORBIDDEN("ADMIN_SELF_ACTION_FORBIDDEN", "Cannot change your own admin account status", HttpStatus.BAD_REQUEST),
    INVALID_ADMIN_CREDENTIALS("INVALID_ADMIN_CREDENTIALS", "Invalid admin credentials", HttpStatus.UNAUTHORIZED),
    ADMIN_LOGIN_LOCKED("ADMIN_LOGIN_BLOCKED", "Too many failed admin login attempts. Try again later.", HttpStatus.TOO_MANY_REQUESTS),
    ADMIN_REFRESH_TOKEN_MISSING("INVALID_REFRESH_TOKEN", "Refresh token missing", HttpStatus.UNAUTHORIZED),
    ADMIN_REFRESH_TOKEN_INVALID("INVALID_REFRESH_TOKEN", "Invalid refresh token", HttpStatus.UNAUTHORIZED),
    ADMIN_REFRESH_TOKEN_EXPIRED("EXPIRED_REFRESH_TOKEN", "Refresh token expired", HttpStatus.UNAUTHORIZED),
    ADMIN_REFRESH_TOKEN_REVOKED("REVOKED_REFRESH_TOKEN", "Refresh token has been revoked", HttpStatus.UNAUTHORIZED),

    ADMIN_TASK_NOT_FOUND("ADMIN_TASK_NOT_FOUND", "Task not found", HttpStatus.NOT_FOUND),
    ADMIN_TASK_NOT_OPEN("ADMIN_TASK_NOT_OPEN", "Task is already claimed or closed", HttpStatus.CONFLICT),
    ADMIN_TASK_ALREADY_CLOSED("ADMIN_TASK_ALREADY_CLOSED", "Task is already closed", HttpStatus.CONFLICT),
    ADMIN_TASK_ASSIGNED_TO_OTHER("ADMIN_TASK_ASSIGNED_TO_OTHER", "Task is assigned to another admin", HttpStatus.CONFLICT),
    ADMIN_TASK_REQUIRES_DOMAIN_ACTION("ADMIN_TASK_REQUIRES_DOMAIN_ACTION",
            "This task closes only through its complaint, appeal or support request decision", HttpStatus.CONFLICT),
    ADMIN_ASSIGNEE_NOT_ACTIVE("ADMIN_ASSIGNEE_NOT_ACTIVE", "Tasks can only be assigned to active admins", HttpStatus.BAD_REQUEST),

    ADMIN_USER_NOT_FOUND("USER_NOT_FOUND", "User not found", HttpStatus.NOT_FOUND),
    ADMIN_RESTRICTION_END_REQUIRED("ADMIN_RESTRICTION_END_REQUIRED",
            "A restriction needs an end date in the future", HttpStatus.BAD_REQUEST),
    ADMIN_SANCTION_SCOPE_REQUIRED("ADMIN_SANCTION_SCOPE_REQUIRED",
            "Pick at least one action to restrict, or block the account", HttpStatus.BAD_REQUEST),
    ADMIN_SANCTION_NOT_FOUND("ADMIN_SANCTION_NOT_FOUND", "Sanction not found", HttpStatus.NOT_FOUND),
    ADMIN_SANCTION_NOT_ACTIVE("ADMIN_SANCTION_NOT_ACTIVE", "Sanction is no longer active", HttpStatus.CONFLICT),
    ADMIN_SANCTION_LINK_INVALID("ADMIN_SANCTION_LINK_INVALID",
            "The linked complaint, help request or order does not concern this user", HttpStatus.BAD_REQUEST),
    ADMIN_SANCTION_NOT_PENDING("ADMIN_SANCTION_NOT_PENDING",
            "This sanction is not waiting for approval", HttpStatus.CONFLICT),
    ADMIN_SANCTION_SELF_APPROVAL("ADMIN_SANCTION_SELF_APPROVAL",
            "An account block needs a second admin; you cannot approve your own request", HttpStatus.FORBIDDEN),
    ADMIN_TASK_EXCLUDED("ADMIN_TASK_EXCLUDED",
            "You requested this decision; another admin has to take the task", HttpStatus.FORBIDDEN),
    ADMIN_LISTING_NOT_FOUND("LISTING_NOT_FOUND", "Listing not found", HttpStatus.NOT_FOUND),
    ADMIN_LISTING_ALREADY_INACTIVE("LISTING_ALREADY_INACTIVE", "Listing is already inactive", HttpStatus.CONFLICT),
    ADMIN_LISTING_NOT_ACTIVE("ADMIN_LISTING_NOT_ACTIVE", "Only an active listing can be deactivated", HttpStatus.CONFLICT),
    ADMIN_ORDER_NOT_FOUND("ORDER_NOT_FOUND", "Order not found", HttpStatus.NOT_FOUND),

    ADMIN_COMPLAINT_NOT_FOUND("COMPLAINT_NOT_FOUND", "Complaint not found", HttpStatus.NOT_FOUND),
    ADMIN_COMPLAINT_ALREADY_CLOSED("COMPLAINT_ALREADY_CLOSED", "Complaint is already closed", HttpStatus.CONFLICT),
    ADMIN_INVALID_APPEAL_DECISION("INVALID_APPEAL_DECISION", "Appeal decision must be APPROVED or REJECTED", HttpStatus.BAD_REQUEST),
    ADMIN_APPEAL_NOT_PENDING("APPEAL_NOT_PENDING", "Appeal is not in PENDING state", HttpStatus.CONFLICT);

    private final String code;
    private final String message;
    private final HttpStatus httpStatus;

    AdminErrorCodes(String code, String message, HttpStatus httpStatus) {
        this.code = code;
        this.message = message;
        this.httpStatus = httpStatus;
    }
}
