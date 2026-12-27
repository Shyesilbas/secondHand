package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.core.util.AfterCommit;
import com.serhat.secondhand.email.application.event.EmailEvent;
import com.serhat.secondhand.email.application.EmailTemplate;
import com.serhat.secondhand.email.application.EmailFormats;
import com.serhat.secondhand.admin.dto.AdminListingSummaryDto;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.complaint.AppealStatus;
import com.serhat.secondhand.complaint.Complaint;
import com.serhat.secondhand.complaint.ComplaintStatus;
import com.serhat.secondhand.complaint.PenaltyAction;
import com.serhat.secondhand.complaint.ViolationCategory;
import com.serhat.secondhand.complaint.config.ComplaintModerationProperties;
import com.serhat.secondhand.complaint.repository.ComplaintRepository;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import com.serhat.secondhand.core.dto.PageRequests;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.admin.util.AdminErrorCodes;
import com.serhat.secondhand.admin.mapper.AdminViewMapper;
import com.serhat.secondhand.email.application.event.EmailEventPublisher;
import com.serhat.secondhand.email.application.event.model.ModerationSanctionEmailData;
import com.serhat.secondhand.listing.application.common.ListingModerationService;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;
import com.serhat.secondhand.listing.domain.repository.listing.ListingRepository;
import com.serhat.secondhand.user.domain.entity.User;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import com.serhat.secondhand.core.util.SearchText;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class AdminListingService {


    private final ListingRepository listingRepository;
    private final ComplaintRepository complaintRepository;
    private final EmailEventPublisher emailEventPublisher;
    private final ComplaintModerationProperties moderationProperties;
    private final AuditLogService auditLogService;
    private final ListingModerationService listingModerationService;

    @PersistenceContext
    private EntityManager entityManager;

    @Transactional(readOnly = true)
    public Page<AdminListingSummaryDto> listListings(String query, ListingStatus status, ListingType type, Long sellerId,
                                                     int page, int size) {
        Pageable pageable = PageRequests.of(page, size);
        AdminPageQuery filter = new AdminPageQuery();

        String q = SearchText.fold(query);
        if (q != null) {
            // Title (Turkish letters folded), listing no, listing id prefix, seller email or name.
            String like = " LIKE :q" + SearchText.ESCAPE;
            filter.and("(" + SearchText.foldSql("l.title") + like + " OR LOWER(l.listingNo)" + like
                    + " OR LOWER(CAST(l.id AS String))" + like + " OR LOWER(s.email)" + like
                    + " OR " + SearchText.fullNameSql("s") + like + ")");
            filter.param("q", SearchText.containsPattern(q));
        }
        filter.andEquals("l.status", "status", status);
        filter.andEquals("l.listingType", "type", type);
        filter.andEquals("l.seller.id", "sellerId", sellerId);

        return filter.fetch(entityManager, Listing.class,
                "SELECT l FROM Listing l LEFT JOIN FETCH l.seller s", "SELECT COUNT(l) FROM Listing l LEFT JOIN l.seller s",
                "ORDER BY l.createdAt DESC", pageable, listings -> {
                    Map<UUID, Long> complaintCounts = complaintCounts(listings.stream().map(Listing::getId).toList());
                    return listings.stream().map(l -> toDto(l, complaintCounts.getOrDefault(l.getId(), 0L))).toList();
                });
    }

    @Transactional
    public AdminListingSummaryDto deactivateListing(UUID listingId, String reason, AdminAccount admin) {
        Listing listing = listingRepository.findById(listingId)
                .orElseThrow(() -> new BusinessException(AdminErrorCodes.ADMIN_LISTING_NOT_FOUND));
        if (listing.getStatus() == ListingStatus.INACTIVE) {
            throw new BusinessException(AdminErrorCodes.ADMIN_LISTING_ALREADY_INACTIVE);
        }
        String trimmedReason = reason.trim();
        LocalDateTime now = LocalDateTime.now();

        // A draft, sold or deleted listing keeps its status: turning it INACTIVE would let the seller
        // publish it again, which revives deleted listings and skips the draft's publish checks.
        if (!listingModerationService.suspend(listingId)) {
            throw new BusinessException(AdminErrorCodes.ADMIN_LISTING_NOT_ACTIVE);
        }

        User seller = listing.getSeller();
        if (seller != null) {
            // Create an appealable moderation record so the seller can file an appeal via /complaints
            Complaint moderationRecord = Complaint.builder()
                    .complainer(seller)
                    .complainedUser(seller)
                    .listing(listing)
                    .reason("Yönetici İlan Moderasyonu")
                    .description(trimmedReason)
                    .status(ComplaintStatus.RESOLVED)
                    .violationCategory(ViolationCategory.INAPPROPRIATE_CONTENT)
                    .penaltyAction(PenaltyAction.LISTING_SUSPENDED)
                    .appealStatus(AppealStatus.NONE)
                    .adminNotes(trimmedReason)
                    .resolvedAt(now)
                    .eligibleForReviewAt(now)
                    .build();
            Complaint savedRecord = complaintRepository.save(moderationRecord);

            LocalDateTime appealDeadline = now.plus(moderationProperties.getReview().getAppealWindow());
            String listingLabel = (listing.getListingNo() != null ? "#" + listing.getListingNo() + " - " : "")
                    + (listing.getTitle() != null ? listing.getTitle() : "");
            ModerationSanctionEmailData emailData = ModerationSanctionEmailData.builder()
                    .complaintId(savedRecord.getId())
                    .violation("ADMIN_MODERATION")
                    .adminNotes(trimmedReason)
                    .listingTitle(listingLabel)
                    .appealDeadline(EmailFormats.dateTime(appealDeadline))
                    .build();
            publishEmailAfterCommit(EmailEvent.of(
                    EmailTemplate.LISTING_DEACTIVATED_BY_ADMIN, seller, emailData, listingLabel));
        }

        auditLogService.logAdminAction(
                admin.getId(), admin.getEmail(),
                "LISTING_DEACTIVATED",
                "listing:" + listing.getId() + "(" + listing.getListingNo() + ")",
                trimmedReason);
        return toDto(listing, complaintCounts(List.of(listing.getId())).getOrDefault(listing.getId(), 0L));
    }

    private Map<UUID, Long> complaintCounts(List<UUID> listingIds) {
        if (listingIds.isEmpty()) {
            return Map.of();
        }
        Map<UUID, Long> counts = new HashMap<>();
        complaintRepository.countByListingIds(listingIds)
                .forEach(row -> counts.put(row.listingId(), row.count()));
        return counts;
    }

    private void publishEmailAfterCommit(EmailEvent emailEvent) {
        AfterCommit.runOrLog("publish listing deactivation email", () -> emailEventPublisher.publish(emailEvent));
    }

    private static AdminListingSummaryDto toDto(Listing l, long complaintCount) {
        return new AdminListingSummaryDto(
                l.getId(),
                l.getListingNo(),
                l.getTitle(),
                l.getListingType(),
                l.getStatus(),
                l.getPrice(),
                l.getCurrency(),
                l.getSeller() != null ? l.getSeller().getId() : null,
                l.getSeller() != null ? l.getSeller().getEmail() : null,
                AdminViewMapper.fullName(l.getSeller()),
                complaintCount,
                l.getCreatedAt()
        );
    }
}
