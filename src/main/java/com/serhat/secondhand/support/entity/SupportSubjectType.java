package com.serhat.secondhand.support.entity;

/** The record a support request was raised from. */
public enum SupportSubjectType {
    ORDER,
    PAYMENT,
    /** An appeal against an admin or legacy sanction ({@code UserSanction}). */
    SANCTION
}
