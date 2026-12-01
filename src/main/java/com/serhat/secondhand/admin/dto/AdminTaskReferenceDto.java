package com.serhat.secondhand.admin.dto;

/**
 * What a task points at, resolved for display and navigation: the record's label and state plus the user it
 * concerns (complained-about user for complaints and appeals, requester for support requests).
 */
public record AdminTaskReferenceDto(
        String referenceType,
        String referenceId,
        String label,
        String state,
        Long subjectUserId,
        String subjectUserEmail
) {
}
