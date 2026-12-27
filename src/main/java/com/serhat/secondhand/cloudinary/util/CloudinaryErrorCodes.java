package com.serhat.secondhand.cloudinary.util;

import com.serhat.secondhand.core.exception.ErrorCode;
import lombok.Getter;
import org.springframework.http.HttpStatus;

@Getter
public enum CloudinaryErrorCodes implements ErrorCode {
    IMAGE_EMPTY("IMAGE_EMPTY", "The image file is empty.", HttpStatus.BAD_REQUEST),
    IMAGE_TYPE_NOT_ALLOWED("IMAGE_TYPE_NOT_ALLOWED", "Invalid file type. Only JPEG, PNG, GIF and WebP are allowed.", HttpStatus.BAD_REQUEST),
    IMAGE_TOO_LARGE("IMAGE_TOO_LARGE", "The image must be 10 MB or smaller.", HttpStatus.PAYLOAD_TOO_LARGE),
    IMAGE_UPLOAD_FAILED("IMAGE_UPLOAD_FAILED", "Failed to upload image. Please check your file and try again.", HttpStatus.BAD_REQUEST),
    IMAGE_UPLOAD_UNEXPECTED_ERROR("IMAGE_UPLOAD_UNEXPECTED_ERROR", "An unexpected error occurred while uploading the image. Please try again later.", HttpStatus.INTERNAL_SERVER_ERROR);

    private final String code;
    private final String message;
    private final HttpStatus httpStatus;

    CloudinaryErrorCodes(String code, String message, HttpStatus httpStatus) {
        this.code = code;
        this.message = message;
        this.httpStatus = httpStatus;
    }
}
