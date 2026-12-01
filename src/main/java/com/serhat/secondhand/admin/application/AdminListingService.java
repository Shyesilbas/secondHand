package com.serhat.secondhand.admin.application;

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
import com.serhat.secondhand.email.application.event.impl.ModerationSanctionEmailEvent;
import com.serhat.secondhand.email.application.event.model.ModerationSanctionEmailData;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;
import com.serhat.secondhand.listing.domain.repository.listing.ListingRepository;
import com.serhat.secondhand.user.domain.entity.User;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.TypedQuery;
import com.serhat.secondhand.core.util.SearchText;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class AdminListingService {

    private static final DateTimeFormatter DEADLINE_FMT = DateTimeFormatter.ofPattern("dd.MM.yyyy HH:mm");

    private final ListingRepository listingRepository;
    private final ComplaintRepository complaintRepository;
    private final EmailEventPublisher emailEventPublisher;
    private final ComplaintModerationProperties moderationProperties;
    private final AuditLogService auditLogService;

    @PersistenceContext
    private EntityManager entityManager;

    @Transactional(readOnly = true)
    public Page<AdminListingSummaryDto> listListings(String query, ListingStatus status, ListingType type, Long sellerId,
                                                     int page, int size) {
        Pageable pageable = PageRequests.of(page, size);
        StringBuilder where = new StringBuilder(" WHERE 1=1");
        Map<String, Object> params = new HashMap<>();

        String q = SearchText.fold(query);
        if (q != null) {
            // Title (Turkish letters folded), listing no, listing id prefix, seller email or name.
            String like = " LIKE :q" + SearchText.ESCAPE;
            where.append(" AND (" + SearchText.foldSql("l.title") + like + " OR LOWER(l.listingNo)" + like
                    + " OR LOWER(CAST(l.id AS String))" + like + " OR LOWER(s.email)" + like
                    + " OR " + SearchText.fullNameSql("s") + like + ")");
            params.put("q", SearchText.containsPattern(q));
        }
        if (status != null) {
            where.append(" AND l.status = :status");
            params.put("status", status);
        }
        if (type != null) {
            where.append(" AND l.listingType = :type");
            params.put("type", type);
        }
        if (sellerId != null) {
            where.append(" AND l.seller.id = :sellerId");
            params.put("sellerId", sellerId);
        }

        TypedQuery<Listing> dataQuery = entityManager.createQuery(
                "SELECT l FROM Listing l LEFT JOIN FETCH l.seller s" + where + " ORDER BY l.createdAt DESC", Listing.class);
        TypedQuery<Long> countQuery = entityManager.createQuery(
                "SELECT COUNT(l) FROM Listing l LEFT JOIN l.seller s" + where, Long.class);
        params.forEach((k, v) -> {
            dataQuery.setParameter(k, v);
            countQuery.setParameter(k, v);
        });

        dataQuery.setFirstResult((int) pageable.getOffset());
        dataQuery.setMaxResults(pageable.getPageSize());

        List<Listing> listings = dataQuery.getResultList();
        Map<UUID, Long> complaintCounts = complaintCounts(listings.stream().map(Listing::getId).toList());
        List<AdminListingSummaryDto> content = new ArrayList<>();
        for (Listing l : listings) {
            content.add(toDto(l, complaintCounts.getOrDefault(l.getId(), 0L)));
        }
        long total = countQuery.getSingleResult();
        return new PageImpl<>(content, pageable, total);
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

        listing.setStatus(ListingStatus.INACTIVE);
        listingRepository.save(listing);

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
                    .userName(seller.getName())
                    .complaintId(savedRecord.getId())
                    .violationLabel("Yönetici İlan Moderasyonu")
                    .adminNotes(trimmedReason)
                    .listingTitle(listingLabel)
                    .appealDeadline(appealDeadline.format(DEADLINE_FMT))
                    .build();
            ModerationSanctionEmailEvent emailEvent = ModerationSanctionEmailEvent.listingSuspended(
                    seller,
                    "İlanınız yayından kaldırıldı: " + listingLabel,
                    emailData
            );
            publishEmailAfterCommit(emailEvent);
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
                .forEach(row -> counts.put((UUID) row[0], (Long) row[1]));
        return counts;
    }

    private void publishEmailAfterCommit(ModerationSanctionEmailEvent emailEvent) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    try {
                        emailEventPublisher.publish(emailEvent);
                    } catch (Exception e) {
                        log.warn("Failed to publish listing deactivation email: {}", e.getMessage());
                    }
                }
            });
        } else {
            emailEventPublisher.publish(emailEvent);
        }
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
