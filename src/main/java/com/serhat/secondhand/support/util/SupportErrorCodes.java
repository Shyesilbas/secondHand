package com.serhat.secondhand.support.util;

import com.serhat.secondhand.core.exception.ErrorCode;
import lombok.Getter;
import org.springframework.http.HttpStatus;

@Getter
public enum SupportErrorCodes implements ErrorCode {
    SUPPORT_REQUEST_NOT_FOUND("SUPPORT_REQUEST_NOT_FOUND", "Support request not found", HttpStatus.NOT_FOUND),
    SUPPORT_SUBJECT_REQUIRED("SUPPORT_SUBJECT_REQUIRED",
            "An order request needs orderId and a payment request needs paymentId", HttpStatus.BAD_REQUEST),
    SUPPORT_ORDER_NOT_FOUND("SUPPORT_ORDER_NOT_FOUND", "Order not found", HttpStatus.NOT_FOUND),
    SUPPORT_SANCTION_NOT_FOUND("SUPPORT_SANCTION_NOT_FOUND", "Restriction not found", HttpStatus.NOT_FOUND),
    SUPPORT_SANCTION_NOT_APPEALABLE("SUPPORT_SANCTION_NOT_APPEALABLE",
            "Only a running restriction applied by the team can be appealed here; complaint decisions are appealed on the complaint",
            HttpStatus.CONFLICT),
    SUPPORT_PAYMENT_NOT_FOUND("SUPPORT_PAYMENT_NOT_FOUND", "Payment record not found", HttpStatus.NOT_FOUND),
    SUPPORT_SUBJECT_NOT_OWNED("SUPPORT_SUBJECT_NOT_OWNED", "You can only ask for help on your own orders and payments",
            HttpStatus.FORBIDDEN),
    SUPPORT_ITEMS_REQUIRED("SUPPORT_ITEMS_REQUIRED", "Select at least one order item", HttpStatus.BAD_REQUEST),
    SUPPORT_ITEM_NOT_IN_ORDER("SUPPORT_ITEM_NOT_IN_ORDER", "A selected item does not belong to this order or to you",
            HttpStatus.BAD_REQUEST),
    SUPPORT_ITEMS_NOT_ALLOWED("SUPPORT_ITEMS_NOT_ALLOWED", "This payment is not linked to an order", HttpStatus.BAD_REQUEST),
    SUPPORT_REQUEST_ALREADY_OPEN("SUPPORT_REQUEST_ALREADY_OPEN", "You already have an open help request for this record",
            HttpStatus.CONFLICT),
    SUPPORT_REQUEST_ALREADY_RESOLVED("SUPPORT_REQUEST_ALREADY_RESOLVED", "Support request is already resolved",
            HttpStatus.CONFLICT);

    private final String code;
    private final String message;
    private final HttpStatus httpStatus;

    SupportErrorCodes(String code, String message, HttpStatus httpStatus) {
        this.code = code;
        this.message = message;
        this.httpStatus = httpStatus;
    }
}
