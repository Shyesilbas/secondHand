package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.dto.AdminNavCountsDto;
import com.serhat.secondhand.complaint.AppealStatus;
import com.serhat.secondhand.complaint.repository.ComplaintRepository;
import com.serhat.secondhand.core.outbox.OutboxAdminService;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import com.serhat.secondhand.user.domain.repository.UserSanctionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Sidebar attention counts. Every open admin tab polls them, so one result is shared per instance
 * for {@link #CACHE_TTL_NANOS}; a count may lag that long behind a change.
 */
@Service
@RequiredArgsConstructor
public class AdminNavCountService {

    static final long CACHE_TTL_NANOS = 15_000_000_000L;

    private final AdminTaskQueryService adminTaskQueryService;
    private final ComplaintRepository complaintRepository;
    private final UserSanctionRepository userSanctionRepository;
    private final OutboxAdminService outboxAdminService;

    private final AtomicReference<Cached> cache = new AtomicReference<>();

    private record Cached(AdminNavCountsDto counts, long computedAt) {
    }

    @Transactional(readOnly = true)
    public AdminNavCountsDto getCounts() {
        long now = System.nanoTime();
        Cached cached = cache.get();
        if (cached != null && now - cached.computedAt() < CACHE_TTL_NANOS) {
            return cached.counts();
        }
        AdminNavCountsDto counts = new AdminNavCountsDto(
                adminTaskQueryService.countOverdueSupportTasks(LocalDateTime.now()),
                complaintRepository.countByAppealStatus(AppealStatus.PENDING),
                userSanctionRepository.countByStatus(SanctionStatus.PENDING_APPROVAL),
                outboxAdminService.countFailed());
        cache.set(new Cached(counts, now));
        return counts;
    }
}
