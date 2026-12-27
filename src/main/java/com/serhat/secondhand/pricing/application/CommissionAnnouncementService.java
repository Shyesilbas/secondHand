package com.serhat.secondhand.pricing.application;

import com.serhat.secondhand.email.application.event.EmailEvent;
import com.serhat.secondhand.email.application.EmailTexts;
import com.serhat.secondhand.email.application.EmailTemplate;
import com.serhat.secondhand.email.application.EmailFormats;
import com.serhat.secondhand.pricing.dto.FeeScheduleDto;
import com.serhat.secondhand.core.config.PlatformFeeConfig;
import com.serhat.secondhand.email.application.event.EmailEventPublisher;
import com.serhat.secondhand.email.domain.entity.enums.EmailType;
import com.serhat.secondhand.email.domain.repository.EmailRepository;
import com.serhat.secondhand.user.application.SystemAccountService;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.entity.enums.AccountStatus;
import com.serhat.secondhand.user.domain.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * One-time announcement of the commission and fee rules to every active user. Re-running it is safe:
 * a user who already has the announcement mail (same type and subject) is skipped.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class CommissionAnnouncementService {

    private static final int BATCH_SIZE = 150;

    private final EmailEventPublisher emailEventPublisher;
    private final EmailTexts emailTexts;
    private final EmailRepository emailRepository;
    private final UserRepository userRepository;
    private final SystemAccountService systemAccountService;
    private final PlatformFeeConfig platformFeeConfig;
    private final FeeScheduleService feeScheduleService;

    /** Returns how many mails were queued. */
    public int announceToAllUsers() {
        String subject = emailTexts.subject(EmailTemplate.COMMISSION_ANNOUNCEMENT);
        Map<String, Object> data = announcementData();
        int queued = 0;
        Pageable pageable = PageRequest.of(0, BATCH_SIZE);
        Page<User> batch;
        do {
            batch = userRepository.findAll(pageable);
            List<Long> userIds = batch.getContent().stream().map(User::getId).toList();
            Set<Long> alreadySent = userIds.isEmpty() ? Set.of()
                    : emailRepository.findUserIdsBySubjectAndEmailType(userIds, EmailType.PLATFORM_ANNOUNCEMENT, subject);
            for (User user : batch.getContent()) {
                if (user.getAccountStatus() != AccountStatus.ACTIVE
                        || systemAccountService.isSystemAccount(user)
                        || alreadySent.contains(user.getId())) {
                    continue;
                }
                emailEventPublisher.publish(EmailEvent.of(EmailTemplate.COMMISSION_ANNOUNCEMENT, user, data));
                queued++;
            }
            pageable = batch.nextPageable();
        } while (batch.hasNext());
        log.info("Commission announcement queued for {} users", queued);
        return queued;
    }

    private Map<String, Object> announcementData() {
        var schedule = feeScheduleService.getFeeSchedule();
        Map<String, Object> data = new HashMap<>();
        data.put("effectiveFrom", EmailFormats.date(platformFeeConfig.getCommission().getEffectiveFrom()));
        data.put("bands", schedule.commission().bands().stream().map(CommissionAnnouncementService::band).toList());
        data.put("listingFee", EmailFormats.amount(schedule.listingFee().totalFee()));
        data.put("shippingFee", EmailFormats.amount(schedule.shippingFee()));
        data.put("freeShippingThreshold", schedule.freeShippingThreshold() == null
                ? null : EmailFormats.amount(schedule.freeShippingThreshold()));
        return data;
    }

    /** {@code max} is inclusive, one kurus below the next band; null for the last band. */
    private static Map<String, Object> band(FeeScheduleDto.Band band) {
        Map<String, Object> row = new HashMap<>();
        row.put("min", EmailFormats.amount(band.minAmount()));
        row.put("max", band.maxAmount() == null
                ? null : EmailFormats.amount(band.maxAmount().subtract(new BigDecimal("0.01"))));
        row.put("rate", band.ratePercent().stripTrailingZeros().toPlainString());
        return row;
    }
}
