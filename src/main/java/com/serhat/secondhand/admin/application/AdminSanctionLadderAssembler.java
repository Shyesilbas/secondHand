package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.dto.AdminComplaintHistoryItemDto;
import com.serhat.secondhand.admin.dto.AdminSanctionLadderDto;
import com.serhat.secondhand.complaint.Complaint;
import com.serhat.secondhand.complaint.PenaltyAction;
import com.serhat.secondhand.complaint.config.ComplaintModerationProperties;
import com.serhat.secondhand.complaint.repository.ComplaintRepository;
import com.serhat.secondhand.complaint.review.SanctionDecision;
import com.serhat.secondhand.complaint.review.SanctionPolicy;
import com.serhat.secondhand.core.dto.PageRequests;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

/**
 * What the sanction ladder recommends for an open complaint and why: the counts it is based on, the next step, a
 * sentence the admin reads and the user's earlier complaints. It only shows; {@link AdminComplaintService} applies.
 */
@Component
@RequiredArgsConstructor
public class AdminSanctionLadderAssembler {

    private static final int HISTORY_LIMIT = 15;

    private final ComplaintRepository complaintRepository;
    private final SanctionPolicy sanctionPolicy;
    private final ComplaintModerationProperties moderationProperties;

    public AdminSanctionLadderDto build(Complaint complaint) {
        User target = complaint.getComplainedUser();
        LocalDateTime now = LocalDateTime.now();
        int effectiveWarnings = sanctionPolicy.effectiveWarnings(target, now);
        long upheldCount = complaintRepository.countUpheldAgainst(target.getId());
        long priorTempBans = complaintRepository.countPenaltiesAgainst(target.getId(), PenaltyAction.TEMP_BAN_7_DAYS);
        boolean listingComplaint = complaint.getListing() != null;

        SanctionDecision decision = sanctionPolicy.recommendNextStep(effectiveWarnings, priorTempBans, listingComplaint);
        var rules = moderationProperties.getReview();

        List<AdminComplaintHistoryItemDto> history = complaintRepository
                .findHistoryByComplainedUserId(target.getId(), PageRequests.of(0, HISTORY_LIMIT))
                .stream()
                .map(h -> new AdminComplaintHistoryItemDto(
                        h.getId(),
                        h.getReason(),
                        h.getStatus(),
                        h.getViolationCategory(),
                        h.getPenaltyAction(),
                        h.getAppealStatus(),
                        h.getCreatedAt(),
                        h.getResolvedAt()))
                .toList();

        return new AdminSanctionLadderDto(
                effectiveWarnings,
                upheldCount,
                priorTempBans,
                rules.getWarningEscalationThreshold(),
                rules.getTempBansBeforePermBan(),
                decision.penalty(),
                buildExplanation(decision, effectiveWarnings, priorTempBans, rules),
                history);
    }

    private static String buildExplanation(
            SanctionDecision decision,
            int effectiveWarnings,
            long priorTempBans,
            ComplaintModerationProperties.Review rules) {
        return switch (decision.penalty()) {
            case PERM_BAN -> String.format(
                    "Kullanıcının %d önceki geçici uzaklaştırması (eşik: %d) bulunduğu için ceza katmanı kalıcı yasaklama öneriyor.",
                    priorTempBans, rules.getTempBansBeforePermBan());
            case TEMP_BAN_7_DAYS -> String.format(
                    "Kullanıcının %d aktif uyarısı (eşik: %d) bulunduğu için ceza katmanı 7 günlük geçici uzaklaştırma öneriyor.",
                    effectiveWarnings, rules.getWarningEscalationThreshold());
            case LISTING_SUSPENDED ->
                    "İlan bazlı şikayet ve aktif uyarı eşiği altında olduğu için ceza katmanı ilanın askıya alınmasını öneriyor.";
            case WARNING -> String.format(
                    "Kullanıcının %d aktif uyarısı (eşik: %d) bulunduğu için sıradaki adım uyarı olarak hesaplandı.",
                    effectiveWarnings, rules.getWarningEscalationThreshold());
            case NONE -> "Ceza gerektirmeyen durum.";
        };
    }
}
