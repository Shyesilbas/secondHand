package com.serhat.secondhand.email.application.event.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/** Content of the sanction emails; dates are preformatted, labels already in Turkish. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserSanctionEmailData {
    private String userName;
    private String sanctionNo;
    private boolean accountBlock;
    private List<String> blockedActions;
    private String reasonLabel;
    private String userMessage;
    private String startsAt;
    private String endsAt;
    private String liftMessage;
    private boolean appealViaSupport;
    private String complaintId;
}
