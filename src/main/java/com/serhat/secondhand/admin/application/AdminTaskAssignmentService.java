package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.config.AdminAssignmentProperties;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.admin.entity.AdminAvailability;
import com.serhat.secondhand.admin.entity.AdminStatus;
import com.serhat.secondhand.admin.entity.AdminTask;
import com.serhat.secondhand.admin.repository.AdminAccountRepository;
import com.serhat.secondhand.admin.repository.AdminTaskRepository;
import com.serhat.secondhand.core.dto.PageRequests;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Routes OPEN tasks to admins who marked themselves {@link AdminAvailability#AVAILABLE}.
 * <p>
 * Routing is not claiming: an assigned task stays OPEN (its SLA keeps running) until the assignee claims it.
 * The least loaded admin under {@link AdminAssignmentProperties#getMaxActiveTasksPerAdmin()} wins; ties go to
 * the admin who received a task least recently. Every write is a conditional UPDATE, so concurrent routing
 * never double-assigns a task.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AdminTaskAssignmentService {

    private static final int POOL_BATCH = 200;

    private final AdminAccountRepository adminAccountRepository;
    private final AdminTaskRepository adminTaskRepository;
    private final AdminAssignmentProperties properties;

    /** Routes one freshly created task; leaves it in the pool when nobody is available. */
    @Transactional
    public Optional<AdminAccount> assignIfPossible(Long taskId) {
        Map<Long, Long> load = new HashMap<>();
        List<AdminAccount> candidates = loadCandidates(load);
        Long excluded = adminTaskRepository.findById(taskId).map(AdminTask::getExcludedAdminId).orElse(null);
        return assignToBest(taskId, excluded, candidates, load, LocalDateTime.now());
    }

    /** Hands out the unassigned OPEN pool (highest priority, then oldest first) until capacity runs out. */
    @Transactional
    public int distributeOpenPool() {
        Map<Long, Long> load = new HashMap<>();
        List<AdminAccount> candidates = loadCandidates(load);
        if (candidates.isEmpty()) {
            return 0;
        }
        List<AdminTask> pool = adminTaskRepository.findUnassignedOpen(PageRequests.of(0, POOL_BATCH)).stream()
                .sorted(Comparator.comparing((AdminTask t) -> t.getPriority().ordinal()).reversed()
                        .thenComparing(AdminTask::getCreatedAt))
                .toList();
        LocalDateTime now = LocalDateTime.now();
        int assigned = 0;
        for (AdminTask task : pool) {
            Optional<AdminAccount> assignee = assignToBest(task.getId(), task.getExcludedAdminId(), candidates, load, now);
            if (assignee.isEmpty() && candidates.stream().noneMatch(a -> hasCapacity(a, load))) {
                break;
            }
            if (assignee.isPresent()) {
                assigned++;
            }
        }
        if (assigned > 0) {
            log.info("Distributed {} pooled admin task(s) to available admins", assigned);
        }
        return assigned;
    }

    /** Returns an admin's routed but unclaimed tasks to the pool and re-routes them to others. */
    @Transactional
    public int releaseAndRedistribute(Long adminId) {
        int released = adminTaskRepository.releaseUnclaimed(adminId, LocalDateTime.now());
        if (released > 0) {
            log.info("Released {} unclaimed task(s) of admin {} back to the pool", released, adminId);
            distributeOpenPool();
        }
        return released;
    }

    /** Safety net for tasks created while nobody was available and for capacity freed without an event. */
    @Scheduled(fixedDelayString = "${app.admin.assignment.pool-sweep-interval:PT1M}")
    @SchedulerLock(name = "adminTaskPoolSweep", lockAtMostFor = "PT50S", lockAtLeastFor = "PT10S")
    @Transactional
    public void sweepPool() {
        try {
            distributeOpenPool();
        } catch (Exception e) {
            log.warn("Admin task pool sweep failed: {}", e.getMessage());
        }
    }

    private List<AdminAccount> loadCandidates(Map<Long, Long> load) {
        List<AdminAccount> candidates = adminAccountRepository
                .findByStatusAndAvailability(AdminStatus.ACTIVE, AdminAvailability.AVAILABLE);
        if (candidates.isEmpty()) {
            return candidates;
        }
        for (Object[] row : adminTaskRepository.countActiveLoadByAdmin(
                candidates.stream().map(AdminAccount::getId).toList())) {
            load.put((Long) row[0], (Long) row[1]);
        }
        return candidates;
    }

    /** Least-loaded available admin with capacity, never {@code excludedAdminId} (four-eyes tasks). */
    private Optional<AdminAccount> assignToBest(Long taskId, Long excludedAdminId, List<AdminAccount> candidates,
                                                Map<Long, Long> load, LocalDateTime now) {
        Optional<AdminAccount> best = candidates.stream()
                .filter(a -> hasCapacity(a, load))
                .filter(a -> excludedAdminId == null || !excludedAdminId.equals(a.getId()))
                .min(Comparator.comparingLong((AdminAccount a) -> load.getOrDefault(a.getId(), 0L))
                        .thenComparing(AdminAccount::getLastAssignedAt,
                                Comparator.nullsFirst(Comparator.naturalOrder()))
                        .thenComparing(AdminAccount::getId));
        if (best.isEmpty()) {
            return Optional.empty();
        }
        AdminAccount admin = best.get();
        AdminAccount reference = adminAccountRepository.getReferenceById(admin.getId());
        if (adminTaskRepository.assignIfUnassigned(taskId, reference, now) == 0) {
            return Optional.empty();
        }
        load.merge(admin.getId(), 1L, Long::sum);
        admin.setLastAssignedAt(now);
        adminAccountRepository.touchLastAssigned(admin.getId(), now);
        return best;
    }

    private boolean hasCapacity(AdminAccount admin, Map<Long, Long> load) {
        return load.getOrDefault(admin.getId(), 0L) < properties.getMaxActiveTasksPerAdmin();
    }
}
