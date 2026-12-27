package com.serhat.secondhand.user.util;

import com.serhat.secondhand.core.exception.ErrorCode;
import lombok.Getter;
import org.springframework.http.HttpStatus;

@Getter
public enum UserErrorCodes implements ErrorCode {
    USER_NOT_FOUND_BY_EMAIL("USER_NOT_FOUND_BY_EMAIL", "User not found with email", HttpStatus.NOT_FOUND),
    USER_NOT_FOUND("USER_NOT_FOUND_BY_EMAIL", "User not found", HttpStatus.NOT_FOUND),
    USER_NOT_FOUND_BY_ID("USER_NOT_FOUND_BY_ID", "User not found with id", HttpStatus.NOT_FOUND),
    PHONE_NUMBER_UNCHANGED("PHONE_NUMBER_UNCHANGED", "New phone number cannot be the same as the old one", HttpStatus.BAD_REQUEST),
    PHONE_NUMBER_ALREADY_IN_USE("PHONE_NUMBER_ALREADY_IN_USE", "Phone number is already in use", HttpStatus.CONFLICT),
    ACCOUNT_ALREADY_VERIFIED("ACCOUNT_ALREADY_VERIFIED", "Your account is already verified", HttpStatus.BAD_REQUEST),
    NO_ACTIVE_VERIFICATION_CODE("NO_ACTIVE_VERIFICATION_CODE", "No active verification code found. Please request a new code", HttpStatus.BAD_REQUEST),
    INCORRECT_VERIFICATION_CODE("INCORRECT_VERIFICATION_CODE", "Incorrect verification code", HttpStatus.BAD_REQUEST),
    INCORRECT_VERIFICATION_CODE_WITH_ATTEMPTS("INCORRECT_VERIFICATION_CODE_WITH_ATTEMPTS", "Incorrect verification code. Attempts left: %d", HttpStatus.BAD_REQUEST),
    VERIFICATION_ATTEMPTS_EXHAUSTED("VERIFICATION_ATTEMPTS_EXHAUSTED", "Too many incorrect attempts. Please request a new code", HttpStatus.TOO_MANY_REQUESTS),
    CANNOT_BLOCK_SELF("CANNOT_BLOCK_SELF", "You cannot block yourself", HttpStatus.BAD_REQUEST),
    USER_BLOCKED("USER_BLOCKED", "This action is not available between these users", HttpStatus.FORBIDDEN),
    USER_BLOCKED_YOU("USER_BLOCKED_YOU", "This user has blocked you", HttpStatus.FORBIDDEN),
    USER_BLOCKED_BY_YOU("USER_BLOCKED_BY_YOU", "You have blocked this user", HttpStatus.FORBIDDEN),
    SANCTION_SCOPE_REQUIRED("SANCTION_SCOPE_REQUIRED", "A sanction must block at least one action", HttpStatus.BAD_REQUEST),
    SANCTION_END_MUST_BE_FUTURE("SANCTION_END_MUST_BE_FUTURE", "Sanction end date must be in the future", HttpStatus.BAD_REQUEST),
    SANCTION_MESSAGE_REQUIRED("SANCTION_MESSAGE_REQUIRED", "A sanction needs a message for the user", HttpStatus.BAD_REQUEST),
    SANCTION_NOT_PENDING("SANCTION_NOT_PENDING", "Sanction is not pending approval", HttpStatus.CONFLICT),
    SANCTION_NOT_ACTIVE("SANCTION_NOT_ACTIVE", "Sanction is not active", HttpStatus.CONFLICT);

    private final String code;
    private final String message;
    private final HttpStatus httpStatus;

    UserErrorCodes(String code, String message, HttpStatus httpStatus) {
        this.code = code;
        this.message = message;
        this.httpStatus = httpStatus;
    }
}
