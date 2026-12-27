package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.dto.AdminTaskDto;
import com.serhat.secondhand.admin.dto.AdminTaskRefDto;
import com.serhat.secondhand.admin.dto.AdminTaskReferenceDto;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.admin.entity.AdminTask;
import com.serhat.secondhand.complaint.Complaint;
import com.serhat.secondhand.complaint.repository.ComplaintRepository;
import com.serhat.secondhand.support.entity.SupportRequest;
import com.serhat.secondhand.support.repository.SupportRequestRepository;
import com.serhat.secondhand.user.domain.entity.UserSanction;
import com.serhat.secondhand.user.domain.repository.UserSanctionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import static com.serhat.secondhand.admin.application.AdminTaskReferences.*;

/** Turns tasks into DTOs together with a short view of the record each task was opened for. */
@Component
@RequiredArgsConstructor
@Slf4j
class AdminTaskDtoAssembler {

    private final ComplaintRepository complaintRepository;
    private final SupportRequestRepository supportRequestRepository;
    private final UserSanctionRepository sanctionRepository;

    AdminTaskDto toDto(AdminTask task) {
        return toDtos(List.of(task)).get(0);
    }

    /** Resolves every task's referenced record with one query per kind of record. */
    List<AdminTaskDto> toDtos(List<AdminTask> tasks) {
        Set<String> complaintIds = new HashSet<>();
        Set<Long> supportIds = new HashSet<>();
        Set<UUID> sanctionIds = new HashSet<>();
        for (AdminTask t : tasks) {
            if (t.getReferenceId() == null) continue;
            if (REF_SANCTION_APPROVAL.equals(t.getReferenceType())) {
                try {
                    sanctionIds.add(UUID.fromString(t.getReferenceId()));
                } catch (IllegalArgumentException e) {
                    log.warn("Task {} has a malformed sanction reference {}", t.getTaskNo(), t.getReferenceId());
                }
                continue;
            }
            if (REF_COMPLAINT.equals(t.getReferenceType()) || REF_APPEAL.equals(t.getReferenceType())) {
                complaintIds.add(t.getReferenceId());
            } else if (REF_SUPPORT.equals(t.getReferenceType())) {
                try {
                    supportIds.add(Long.valueOf(t.getReferenceId()));
                } catch (NumberFormatException e) {
                    log.warn("Task {} has a non-numeric support reference {}", t.getTaskNo(), t.getReferenceId());
                }
            }
        }
        Map<String, Complaint> complaints = complaintIds.isEmpty() ? Map.of()
                : complaintRepository.findAllWithParties(complaintIds).stream()
                        .collect(Collectors.toMap(Complaint::getId, Function.identity()));
        Map<Long, SupportRequest> supports = supportIds.isEmpty() ? Map.of()
                : supportRequestRepository.findAllWithUserAndOrder(supportIds).stream()
                        .collect(Collectors.toMap(SupportRequest::getId, Function.identity()));

        Map<String, UserSanction> sanctions = sanctionIds.isEmpty() ? Map.of()
                : sanctionRepository.findAllWithUser(sanctionIds).stream()
                        .collect(Collectors.toMap(s -> s.getId().toString(), Function.identity()));

        List<AdminTaskDto> out = new ArrayList<>(tasks.size());
        for (AdminTask t : tasks) {
            out.add(toDto(t, REF_SANCTION_APPROVAL.equals(t.getReferenceType())
                    ? sanctionReference(t, sanctions.get(t.getReferenceId()))
                    : resolveReference(t, complaints, supports)));
        }
        return out;
    }

    private static AdminTaskReferenceDto sanctionReference(AdminTask t, UserSanction s) {
        if (s == null) {
            return new AdminTaskReferenceDto(t.getReferenceType(), t.getReferenceId(), null, null, null, null);
        }
        var user = s.getUser();
        return new AdminTaskReferenceDto(t.getReferenceType(), t.getReferenceId(), s.getSanctionNo(),
                s.getStatus().name(), user != null ? user.getId() : null, user != null ? user.getEmail() : null);
    }

    private static AdminTaskReferenceDto resolveReference(AdminTask t, Map<String, Complaint> complaints,
                                                          Map<Long, SupportRequest> supports) {
        if (t.getReferenceType() == null || t.getReferenceId() == null) {
            return null;
        }
        if (REF_COMPLAINT.equals(t.getReferenceType()) || REF_APPEAL.equals(t.getReferenceType())) {
            Complaint c = complaints.get(t.getReferenceId());
            if (c == null) {
                return new AdminTaskReferenceDto(t.getReferenceType(), t.getReferenceId(), null, null, null, null);
            }
            var subject = c.getComplainedUser();
            String state = REF_APPEAL.equals(t.getReferenceType()) ? c.getAppealStatus().name() : c.getStatus().name();
            return new AdminTaskReferenceDto(t.getReferenceType(), t.getReferenceId(), c.getReason(), state,
                    subject != null ? subject.getId() : null, subject != null ? subject.getEmail() : null);
        }
        if (REF_SUPPORT.equals(t.getReferenceType())) {
            SupportRequest r;
            try {
                r = supports.get(Long.valueOf(t.getReferenceId()));
            } catch (NumberFormatException e) {
                r = null;
            }
            if (r == null) {
                return new AdminTaskReferenceDto(t.getReferenceType(), t.getReferenceId(), null, null, null, null);
            }
            String label = r.getRequestNo() + (r.getOrder() != null ? " · " + r.getOrder().getOrderNumber() : "");
            return new AdminTaskReferenceDto(t.getReferenceType(), t.getReferenceId(), label, r.getStatus().name(),
                    r.getUser() != null ? r.getUser().getId() : null,
                    r.getUser() != null ? r.getUser().getEmail() : null);
        }
        return new AdminTaskReferenceDto(t.getReferenceType(), t.getReferenceId(), null, null, null, null);
    }

    private static AdminTaskDto toDto(AdminTask t, AdminTaskReferenceDto reference) {
        AdminAccount a = t.getAssignedAdmin();
        return new AdminTaskDto(
                t.getId(),
                t.getTaskNo(),
                t.getTaskType(),
                t.getStatus(),
                t.getPriority(),
                t.getTitle(),
                t.getDescription(),
                t.getReferenceType(),
                t.getReferenceId(),
                reference,
                !AdminTaskReferences.isRecordBacked(t),
                a != null ? a.getId() : null,
                a != null ? a.getAdminNo() : null,
                a != null ? a.getFullName() : null,
                t.getAssignedAt(),
                t.getClaimedAt(),
                t.getDueAt(),
                t.getClosedAt(),
                t.getResolutionNote(),
                t.getCreatedAt(),
                t.getExcludedAdminId()
        );
    }

    static AdminTaskRefDto toRef(AdminTask t) {
        AdminAccount a = t.getAssignedAdmin();
        return new AdminTaskRefDto(
                t.getId(),
                t.getTaskNo(),
                t.getStatus(),
                a != null ? a.getId() : null,
                a != null ? a.getFullName() : null,
                t.getDueAt(),
                t.getClaimedAt());
    }
}
