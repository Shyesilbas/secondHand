package com.serhat.secondhand.email.application.event.impl;

import com.serhat.secondhand.email.application.event.EmailEvent;
import com.serhat.secondhand.email.application.event.model.UserSanctionEmailData;
import com.serhat.secondhand.email.domain.entity.enums.EmailPriority;
import com.serhat.secondhand.email.domain.entity.enums.EmailType;
import com.serhat.secondhand.user.domain.entity.User;

/** Sent to the restricted user when a sanction is applied, changed, lifted or ends. */
public class UserSanctionEmailEvent extends EmailEvent<UserSanctionEmailData> {

    private final String templatePath;

    private UserSanctionEmailEvent(User recipient, String subject, EmailType type, String templatePath,
                                   UserSanctionEmailData data) {
        super(recipient, subject, type, EmailPriority.HIGH, data);
        this.templatePath = templatePath;
    }

    public static UserSanctionEmailEvent applied(User recipient, String subject, UserSanctionEmailData data) {
        return new UserSanctionEmailEvent(recipient, subject, EmailType.SANCTION_APPLIED,
                "moderation/sanction-applied.html", data);
    }

    public static UserSanctionEmailEvent updated(User recipient, String subject, UserSanctionEmailData data) {
        return new UserSanctionEmailEvent(recipient, subject, EmailType.SANCTION_UPDATED,
                "moderation/sanction-updated.html", data);
    }

    public static UserSanctionEmailEvent lifted(User recipient, String subject, UserSanctionEmailData data) {
        return new UserSanctionEmailEvent(recipient, subject, EmailType.SANCTION_LIFTED,
                "moderation/sanction-lifted.html", data);
    }

    public static UserSanctionEmailEvent expired(User recipient, String subject, UserSanctionEmailData data) {
        return new UserSanctionEmailEvent(recipient, subject, EmailType.SANCTION_EXPIRED,
                "moderation/sanction-expired.html", data);
    }

    @Override
    public String getTemplatePath() {
        return templatePath;
    }
}
