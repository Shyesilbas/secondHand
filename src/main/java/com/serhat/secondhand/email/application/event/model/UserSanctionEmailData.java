package com.serhat.secondhand.email.application.event.model;

import com.serhat.secondhand.user.domain.entity.enums.RestrictedAction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionReasonCategory;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/** Content of the sanction emails; dates are preformatted, enum values are named by the template. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserSanctionEmailData {
    private String sanctionNo;
    private boolean accountBlock;
    private List<RestrictedAction> blockedActions;
    private SanctionReasonCategory reason;
    private String userMessage;
    private String startsAt;
    private String endsAt;
    private String liftMessage;
    private boolean appealViaSupport;
}
