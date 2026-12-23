package com.serhat.secondhand.email.application.event.model;

/** One product row of an order or payment email; {@code price} is preformatted. */
public record EmailLineItem(String title, int quantity, String price) {
}
