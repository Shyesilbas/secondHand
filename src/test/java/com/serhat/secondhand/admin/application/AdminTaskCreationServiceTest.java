package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.dto.AdminTaskDto;
import com.serhat.secondhand.admin.entity.AdminTask;
import com.serhat.secondhand.admin.entity.AdminTaskPriority;
import com.serhat.secondhand.admin.entity.AdminTaskStatus;
import com.serhat.secondhand.admin.entity.AdminTaskType;
import com.serhat.secondhand.admin.repository.AdminTaskRepository;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminTaskCreationServiceTest {

    private static final LocalDateTime DUE = LocalDateTime.of(2026, 12, 27, 18, 0);

    @Mock private AdminTaskRepository repository;
    @Mock private AdminTaskAssignmentService assignmentService;
    @Mock private AdminTaskQueryService queryService;
    @Mock private AdminTaskDtoAssembler dtoAssembler;

    private AdminTaskCreationService service;

    @BeforeEach
    void setUp() {
        service = new AdminTaskCreationService(
                repository, assignmentService, queryService, dtoAssembler, mock(AuditLogService.class));
        lenient().when(repository.nextTaskNoSequence()).thenReturn(12L);
        lenient().when(repository.save(any())).thenAnswer(call -> {
            AdminTask task = call.getArgument(0);
            task.setId(40L);
            return task;
        });
    }

    private AdminTask saved() {
        ArgumentCaptor<AdminTask> task = ArgumentCaptor.forClass(AdminTask.class);
        verify(repository).save(task.capture());
        return task.getValue();
    }

    @Test
    void complaintTaskKeepsTheReferenceAndIsRoutedOnce() {
        AdminTaskDto routed = mock(AdminTaskDto.class);
        when(queryService.getTask(40L)).thenReturn(routed);

        assertThat(service.createComplaintTask("cmp-1", "ilan:7", "x".repeat(200), DUE)).isSameAs(routed);

        AdminTask task = saved();
        assertThat(task.getTaskNo()).matches("TSK-\\d{4}-0012");
        assertThat(task.getTaskType()).isEqualTo(AdminTaskType.COMPLAINT_REVIEW);
        assertThat(task.getStatus()).isEqualTo(AdminTaskStatus.OPEN);
        assertThat(task.getPriority()).isEqualTo(AdminTaskPriority.HIGH);
        assertThat(task.getTitle()).isEqualTo("Şikayet: " + "x".repeat(160));
        assertThat(task.getDescription()).startsWith("Hedef: ilan:7 - ");
        assertThat(task.getReferenceType()).isEqualTo(AdminTaskReferences.REF_COMPLAINT);
        assertThat(task.getReferenceId()).isEqualTo("cmp-1");
        assertThat(task.getDueAt()).isEqualTo(DUE);
        verify(assignmentService).assignIfPossible(40L);
    }

    @Test
    void aRecordWithAnUnclosedTaskGetsNoSecondOne() {
        AdminTask open = AdminTask.builder().id(3L).build();
        AdminTaskDto dto = mock(AdminTaskDto.class);
        when(repository.findFirstByReferenceTypeAndReferenceIdAndStatusIn(
                eq(AdminTaskReferences.REF_APPEAL), eq("cmp-1"), any())).thenReturn(Optional.of(open));
        when(dtoAssembler.toDto(open)).thenReturn(dto);

        assertThat(service.createAppealTask("cmp-1", DUE)).isSameAs(dto);

        verify(repository, never()).save(any());
        verifyNoInteractions(assignmentService);
    }

    @Test
    void approvalTaskExcludesItsRequester() {
        UUID sanctionId = UUID.randomUUID();

        service.createSanctionApprovalTask(sanctionId, "SNC-1", "a@b.c", "Dolandırıcılık", 5L, DUE);

        AdminTask task = saved();
        assertThat(task.getExcludedAdminId()).isEqualTo(5L);
        assertThat(task.getReferenceType()).isEqualTo(AdminTaskReferences.REF_SANCTION_APPROVAL);
        assertThat(task.getReferenceId()).isEqualTo(sanctionId.toString());
    }
}
