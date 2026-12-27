package com.serhat.secondhand.order.dto;

public record HandoverConfirmationRequest(Boolean confirmed) {
    public boolean isConfirmed() {
        return Boolean.TRUE.equals(confirmed);
    }
}
