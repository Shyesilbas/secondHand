package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.dto.AdminAccountStatusRequest;
import com.serhat.secondhand.admin.dto.AdminCreateAccountRequest;
import com.serhat.secondhand.admin.dto.AdminMonthlyStatDto;
import com.serhat.secondhand.admin.dto.AdminProfileDto;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.admin.entity.AdminAvailability;
import com.serhat.secondhand.admin.entity.AdminStatus;
import com.serhat.secondhand.admin.entity.AdminTask;
import com.serhat.secondhand.admin.entity.AdminTaskStatus;
import com.serhat.secondhand.admin.repository.AdminAccountRepository;
import com.serhat.secondhand.admin.repository.AdminTaskRepository;
import com.serhat.secondhand.admin.repository.AdminTokenRepository;
import com.serhat.secondhand.auth.application.AccessRevocationService;
import com.serhat.secondhand.auth.domain.entity.enums.TokenStatus;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.admin.util.AdminErrorCodes;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Year;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AdminAccountService {

    private final AdminAccountRepository adminAccountRepository;
    private final AdminTaskRepository adminTaskRepository;
    private final AdminTokenRepository adminTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final AccessRevocationService accessRevocationService;
    private final AuditLogService auditLogService;
    private final AdminTaskAssignmentService assignmentService;

    @Transactional(readOnly = true)
    public List<AdminProfileDto> listAccounts() {
        List<AdminAccount> admins = adminAccountRepository.findAll(Sort.by(Sort.Direction.ASC, "id"));
        Map<Long, Metrics> metrics = loadMetrics(admins.stream().map(AdminAccount::getId).toList());
        return admins.stream()
                .map(admin -> toProfile(admin, metrics.getOrDefault(admin.getId(), Metrics.EMPTY)))
                .toList();
    }

    @Transactional(readOnly = true)
    public AdminProfileDto getProfileWithMetrics(Long adminId) {
        AdminAccount admin = adminAccountRepository.findById(adminId)
                .orElseThrow(() -> new BusinessException(AdminErrorCodes.ADMIN_NOT_FOUND));
        return toProfileWithMetrics(admin);
    }

    @Transactional
    public AdminProfileDto createAccount(AdminCreateAccountRequest request, AdminAccount creator) {
        String email = request.email().trim().toLowerCase();
        if (adminAccountRepository.existsByEmailIgnoreCase(email)) {
            throw new BusinessException(AdminErrorCodes.ADMIN_EMAIL_EXISTS);
        }
        long seq = adminAccountRepository.nextAdminNoSequence();
        String adminNo = String.format("ADM-%d-%04d", Year.now().getValue(), seq);

        AdminAccount created = AdminAccount.builder()
                .adminNo(adminNo)
                .email(email)
                .passwordHash(passwordEncoder.encode(request.password()))
                .fullName(request.fullName().trim())
                .department(request.department())
                .title(request.title() != null && !request.title().isBlank() ? request.title().trim() : null)
                .status(AdminStatus.ACTIVE)
                .createdByAdminId(creator.getId())
                .build();
        adminAccountRepository.save(created);

        auditLogService.logAdminAction(
                creator.getId(), creator.getEmail(),
                "ADMIN_ACCOUNT_CREATED",
                "admin:" + created.getAdminNo() + "(" + created.getEmail() + ")",
                request.reason().trim());

        return toProfileWithMetrics(created);
    }

    @Transactional
    public AdminProfileDto updateStatus(Long targetAdminId, AdminAccountStatusRequest request, AdminAccount actor) {
        if (targetAdminId.equals(actor.getId())) {
            throw new BusinessException(AdminErrorCodes.ADMIN_SELF_ACTION_FORBIDDEN);
        }
        AdminAccount target = adminAccountRepository.findById(targetAdminId)
                .orElseThrow(() -> new BusinessException(AdminErrorCodes.ADMIN_NOT_FOUND));
        target.setStatus(request.status());
        adminAccountRepository.save(target);

        if (request.status() == AdminStatus.SUSPENDED) {
            adminTokenRepository.revokeAllForAdmin(target.getId(), TokenStatus.ACTIVE, TokenStatus.REVOKED);
            accessRevocationService.revokeAllAdminAccess(target.getId());
            target.setAvailability(AdminAvailability.AWAY);
            target.setAvailabilityChangedAt(LocalDateTime.now());
            adminAccountRepository.save(target);
            assignmentService.releaseAndRedistribute(target.getId());
        }

        auditLogService.logAdminAction(
                actor.getId(), actor.getEmail(),
                "ADMIN_STATUS_CHANGE:" + request.status(),
                "admin:" + target.getAdminNo() + "(" + target.getEmail() + ")",
                request.reason().trim());

        return toProfileWithMetrics(target);
    }

    /**
     * Self-selected work state. AVAILABLE pulls pooled tasks; AWAY returns routed but unclaimed tasks to the
     * pool; ON_TASK keeps current work and stops new routing.
     */
    @Transactional
    public AdminProfileDto updateAvailability(Long adminId, AdminAvailability availability) {
        AdminAccount admin = adminAccountRepository.findById(adminId)
                .orElseThrow(() -> new BusinessException(AdminErrorCodes.ADMIN_NOT_FOUND));
        if (admin.getAvailability() != availability) {
            admin.setAvailability(availability);
            admin.setAvailabilityChangedAt(LocalDateTime.now());
            adminAccountRepository.save(admin);
        }
        if (availability == AdminAvailability.AVAILABLE) {
            assignmentService.distributeOpenPool();
        } else if (availability == AdminAvailability.AWAY) {
            assignmentService.releaseAndRedistribute(adminId);
        }
        return getProfileWithMetrics(adminId);
    }

    @Transactional(readOnly = true)
    public List<AdminMonthlyStatDto> getMonthlyClosedStats(Long adminId) {
        if (!adminAccountRepository.existsById(adminId)) {
            throw new BusinessException(AdminErrorCodes.ADMIN_NOT_FOUND);
        }
        YearMonth current = YearMonth.now();
        YearMonth start = current.minusMonths(5);
        LocalDateTime since = start.atDay(1).atStartOfDay();

        List<AdminTask> closed = adminTaskRepository.findClosedSince(adminId, AdminTaskStatus.CLOSED, since);
        Map<YearMonth, Long> counts = new HashMap<>();
        for (AdminTask task : closed) {
            if (task.getClosedAt() != null) {
                YearMonth ym = YearMonth.from(task.getClosedAt());
                counts.merge(ym, 1L, Long::sum);
            }
        }

        List<AdminMonthlyStatDto> result = new ArrayList<>(6);
        for (int i = 0; i < 6; i++) {
            YearMonth ym = start.plusMonths(i);
            result.add(new AdminMonthlyStatDto(ym.toString(), counts.getOrDefault(ym, 0L)));
        }
        return result;
    }

    public AdminProfileDto toProfileWithMetrics(AdminAccount admin) {
        if (admin.getId() == null) {
            return toProfile(admin, Metrics.EMPTY);
        }
        return toProfile(admin, loadMetrics(List.of(admin.getId())).getOrDefault(admin.getId(), Metrics.EMPTY));
    }

    /** Task counters and the average handling time for each admin, from one grouped query. */
    private record Metrics(long assignedOpen, long activeTasks, long monthlyClosed, long totalClosed, Double avgMinutes) {
        static final Metrics EMPTY = new Metrics(0, 0, 0, 0, null);
    }

    private Map<Long, Metrics> loadMetrics(List<Long> adminIds) {
        if (adminIds.isEmpty()) {
            return Map.of();
        }
        LocalDateTime monthStart = LocalDate.now().withDayOfMonth(1).atStartOfDay();
        Map<Long, Metrics> out = new HashMap<>();
        for (var row : adminTaskRepository.metricsByAdmin(adminIds, monthStart)) {
            Double avg = row.getAvgMinutes() == null ? null : Math.round(row.getAvgMinutes().doubleValue() * 10.0) / 10.0;
            out.put(row.getAdminId(), new Metrics(
                    row.getAssignedOpen() != null ? row.getAssignedOpen() : 0L,
                    row.getActiveTasks() != null ? row.getActiveTasks() : 0L,
                    row.getMonthlyClosed() != null ? row.getMonthlyClosed() : 0L,
                    row.getTotalClosed() != null ? row.getTotalClosed() : 0L,
                    avg));
        }
        return out;
    }

    private static AdminProfileDto toProfile(AdminAccount admin, Metrics m) {
        return new AdminProfileDto(
                admin.getId(),
                admin.getAdminNo(),
                admin.getEmail(),
                admin.getFullName(),
                admin.getDepartment(),
                admin.getTitle(),
                admin.getStatus(),
                admin.getAvailability(),
                admin.getAvailabilityChangedAt(),
                admin.getLastLoginAt(),
                admin.getCreatedAt(),
                m.assignedOpen(),
                m.activeTasks(),
                m.monthlyClosed(),
                m.totalClosed(),
                m.avgMinutes()
        );
    }
}
