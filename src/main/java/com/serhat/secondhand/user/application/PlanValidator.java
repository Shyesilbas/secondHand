package com.serhat.secondhand.user.application;

import org.springframework.http.HttpStatus;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class PlanValidator {

    private static final String SHOWCASE_LIMIT_EXCEEDED = "SHOWCASE_SLOT_LIMIT_EXCEEDED";

    public void checkShowcaseSlot(User user, int currentSlotCount) {
        int maxSlots = user.getEffectivePlan().getMaxShowcaseSlots();
        if (currentSlotCount >= maxSlots) {
            throw new BusinessException("Mevcut planınız (" + user.getEffectivePlan() + ") bu kadar vitrin ilanına izin vermiyor.", HttpStatus.FORBIDDEN, SHOWCASE_LIMIT_EXCEEDED);
        }
    }
}
