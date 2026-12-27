package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.dto.AdminNavCountsDto;
import com.serhat.secondhand.complaint.AppealStatus;
import com.serhat.secondhand.complaint.repository.ComplaintRepository;
import com.serhat.secondhand.core.outbox.OutboxAdminService;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import com.serhat.secondhand.user.domain.repository.UserSanctionRepository;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class AdminNavCountServiceTest {

    @Test
    void countsComeFromEachSourceAndAreSharedWithinTheCacheWindow() {
        AdminTaskQueryService tasks = mock(AdminTaskQueryService.class);
        ComplaintRepository complaints = mock(ComplaintRepository.class);
        UserSanctionRepository sanctions = mock(UserSanctionRepository.class);
        OutboxAdminService outbox = mock(OutboxAdminService.class);
        when(tasks.countOverdueSupportTasks(any())).thenReturn(2L);
        when(complaints.countByAppealStatus(AppealStatus.PENDING)).thenReturn(3L);
        when(sanctions.countByStatus(SanctionStatus.PENDING_APPROVAL)).thenReturn(1L);
        when(outbox.countFailed()).thenReturn(4L);

        AdminNavCountService service = new AdminNavCountService(tasks, complaints, sanctions, outbox);

        assertThat(service.getCounts()).isEqualTo(new AdminNavCountsDto(2, 3, 1, 4));
        service.getCounts();
        verify(outbox, times(1)).countFailed();
        verify(tasks, times(1)).countOverdueSupportTasks(any());
    }
}
