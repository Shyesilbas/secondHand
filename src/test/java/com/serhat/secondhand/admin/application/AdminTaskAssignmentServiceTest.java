package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.config.AdminAssignmentProperties;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.admin.entity.AdminAvailability;
import com.serhat.secondhand.admin.entity.AdminStatus;
import com.serhat.secondhand.admin.entity.AdminTask;
import com.serhat.secondhand.admin.repository.AdminAccountRepository;
import com.serhat.secondhand.admin.repository.AdminTaskRepository;
import com.serhat.secondhand.admin.repository.projection.AdminActiveLoad;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AdminTaskAssignmentServiceTest {

    private AdminAccountRepository accountRepository;
    private AdminTaskRepository taskRepository;
    private AdminTaskAssignmentService service;

    @BeforeEach
    void setUp() {
        accountRepository = mock(AdminAccountRepository.class);
        taskRepository = mock(AdminTaskRepository.class);
        AdminAssignmentProperties properties = new AdminAssignmentProperties();
        properties.setMaxActiveTasksPerAdmin(2);
        service = new AdminTaskAssignmentService(accountRepository, taskRepository, properties);
        when(accountRepository.getReferenceById(anyLong()))
                .thenAnswer(inv -> AdminAccount.builder().id(inv.getArgument(0)).build());
    }

    private AdminAccount available(long id, LocalDateTime lastAssigned) {
        return AdminAccount.builder().id(id).status(AdminStatus.ACTIVE)
                .availability(AdminAvailability.AVAILABLE).lastAssignedAt(lastAssigned).build();
    }

    @Test
    void leastLoadedAvailableAdminReceivesTheTask() {
        AdminAccount busy = available(1L, null);
        AdminAccount light = available(2L, LocalDateTime.now());
        when(accountRepository.findByStatusAndAvailability(AdminStatus.ACTIVE, AdminAvailability.AVAILABLE))
                .thenReturn(List.of(busy, light));
        when(taskRepository.countActiveLoadByAdmin(any()))
                .thenReturn(List.of(new AdminActiveLoad(1L, 1L)));
        when(taskRepository.assignIfUnassigned(eq(99L), any(), any())).thenReturn(1);

        Optional<AdminAccount> assignee = service.assignIfPossible(99L);

        assertThat(assignee).map(AdminAccount::getId).contains(2L);
        verify(accountRepository).touchLastAssigned(eq(2L), any());
    }

    @Test
    void excludedRequesterIsSkippedEvenWhenLeastLoaded() {
        AdminAccount requester = available(1L, null);
        AdminAccount reviewer = available(2L, LocalDateTime.now());
        when(accountRepository.findByStatusAndAvailability(AdminStatus.ACTIVE, AdminAvailability.AVAILABLE))
                .thenReturn(List.of(requester, reviewer));
        when(taskRepository.countActiveLoadByAdmin(any()))
                .thenReturn(List.of(new AdminActiveLoad(2L, 1L)));
        when(taskRepository.findById(55L)).thenReturn(Optional.of(
                AdminTask.builder().id(55L).excludedAdminId(1L).build()));
        when(taskRepository.assignIfUnassigned(eq(55L), any(), any())).thenReturn(1);

        assertThat(service.assignIfPossible(55L)).map(AdminAccount::getId).contains(2L);

        when(accountRepository.findByStatusAndAvailability(AdminStatus.ACTIVE, AdminAvailability.AVAILABLE))
                .thenReturn(List.of(requester));
        assertThat(service.assignIfPossible(55L)).isEmpty();
    }

    @Test
    void tieGoesToTheAdminWhoWaitedLongest() {
        AdminAccount recent = available(1L, LocalDateTime.now());
        AdminAccount waiting = available(2L, LocalDateTime.now().minusHours(3));
        when(accountRepository.findByStatusAndAvailability(AdminStatus.ACTIVE, AdminAvailability.AVAILABLE))
                .thenReturn(List.of(recent, waiting));
        when(taskRepository.countActiveLoadByAdmin(any())).thenReturn(List.of());
        when(taskRepository.assignIfUnassigned(eq(7L), any(), any())).thenReturn(1);

        assertThat(service.assignIfPossible(7L)).map(AdminAccount::getId).contains(2L);
    }

    @Test
    void taskStaysInPoolWhenEveryAdminIsAtCapacityOrNobodyIsAvailable() {
        when(accountRepository.findByStatusAndAvailability(AdminStatus.ACTIVE, AdminAvailability.AVAILABLE))
                .thenReturn(List.of());
        assertThat(service.assignIfPossible(1L)).isEmpty();

        AdminAccount full = available(3L, null);
        when(accountRepository.findByStatusAndAvailability(AdminStatus.ACTIVE, AdminAvailability.AVAILABLE))
                .thenReturn(List.of(full));
        when(taskRepository.countActiveLoadByAdmin(any()))
                .thenReturn(List.of(new AdminActiveLoad(3L, 2L)));
        assertThat(service.assignIfPossible(1L)).isEmpty();

        verify(taskRepository, never()).assignIfUnassigned(any(), any(), any());
    }

    @Test
    void lostRaceDoesNotCountAsAssignment() {
        when(accountRepository.findByStatusAndAvailability(AdminStatus.ACTIVE, AdminAvailability.AVAILABLE))
                .thenReturn(List.of(available(1L, null)));
        when(taskRepository.countActiveLoadByAdmin(any())).thenReturn(List.of());
        when(taskRepository.assignIfUnassigned(eq(5L), any(), any())).thenReturn(0);

        assertThat(service.assignIfPossible(5L)).isEmpty();
        verify(accountRepository, never()).touchLastAssigned(any(), any());
    }

    @Test
    void releaseRedistributesOnlyWhenSomethingWasReleased() {
        when(taskRepository.releaseUnclaimed(eq(4L), any())).thenReturn(0);
        assertThat(service.releaseAndRedistribute(4L)).isZero();
        verify(accountRepository, never()).findByStatusAndAvailability(any(), any());

        when(taskRepository.releaseUnclaimed(eq(4L), any())).thenReturn(2);
        when(accountRepository.findByStatusAndAvailability(AdminStatus.ACTIVE, AdminAvailability.AVAILABLE))
                .thenReturn(List.of());
        assertThat(service.releaseAndRedistribute(4L)).isEqualTo(2);
        verify(accountRepository).findByStatusAndAvailability(AdminStatus.ACTIVE, AdminAvailability.AVAILABLE);
    }
}
