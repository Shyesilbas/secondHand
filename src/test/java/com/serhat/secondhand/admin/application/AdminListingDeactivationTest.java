package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.listing.application.common.SellerListingsCacheVersion;
import com.serhat.secondhand.email.application.event.model.ModerationSanctionEmailData;
import com.serhat.secondhand.email.application.event.EmailEvent;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.complaint.AppealStatus;
import com.serhat.secondhand.complaint.Complaint;
import com.serhat.secondhand.complaint.ComplaintStatus;
import com.serhat.secondhand.complaint.PenaltyAction;
import com.serhat.secondhand.complaint.config.ComplaintModerationProperties;
import com.serhat.secondhand.complaint.repository.ComplaintRepository;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import com.serhat.secondhand.email.application.event.EmailEventPublisher;
import com.serhat.secondhand.listing.application.common.ListingModerationService;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.listing.domain.entity.SportsListing;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.listing.domain.repository.listing.ListingRepository;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.core.exception.BusinessException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.ArgumentCaptor;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class AdminListingDeactivationTest {

    @Test
    void deactivateListingCreatesAppealableComplaintAndEmailsSeller() {
        ListingRepository listingRepository = mock(ListingRepository.class);
        ComplaintRepository complaintRepository = mock(ComplaintRepository.class);
        EmailEventPublisher emailEventPublisher = mock(EmailEventPublisher.class);
        ComplaintModerationProperties properties = new ComplaintModerationProperties();
        AuditLogService auditLogService = mock(AuditLogService.class);

        AdminListingService service = new AdminListingService(
                listingRepository, complaintRepository, emailEventPublisher, properties, auditLogService,
                new ListingModerationService(listingRepository, mock(SellerListingsCacheVersion.class)));

        UUID listingId = UUID.randomUUID();
        User seller = User.builder().id(55L).name("Ali").email("ali@secondhand.local").build();
        Listing listing = mock(Listing.class);
        when(listing.getId()).thenReturn(listingId);
        when(listing.getListingNo()).thenReturn("LST-1001");
        when(listing.getTitle()).thenReturn("iPhone 15 Pro");
        when(listing.getStatus()).thenReturn(ListingStatus.ACTIVE);
        when(listing.getSeller()).thenReturn(seller);

        when(listingRepository.findById(listingId)).thenReturn(Optional.of(listing));
        when(complaintRepository.save(any(Complaint.class))).thenAnswer(inv -> {
            Complaint c = inv.getArgument(0);
            c.setId("cmp-mod-1");
            return c;
        });

        AdminAccount admin = AdminAccount.builder().id(1L).adminNo("ADM-2026-0001").email("admin@secondhand.local").build();
        service.deactivateListing(listingId, "Sahte ürün şüphesi nedeniyle pasife alındı", admin);

        verify(listing).deactivate();

        ArgumentCaptor<Complaint> complaintCaptor = ArgumentCaptor.forClass(Complaint.class);
        verify(complaintRepository).save(complaintCaptor.capture());
        Complaint saved = complaintCaptor.getValue();
        assertThat(saved.getStatus()).isEqualTo(ComplaintStatus.RESOLVED);
        assertThat(saved.getPenaltyAction()).isEqualTo(PenaltyAction.LISTING_SUSPENDED);
        assertThat(saved.getAppealStatus()).isEqualTo(AppealStatus.NONE);
        assertThat(saved.getAdminNotes()).isEqualTo("Sahte ürün şüphesi nedeniyle pasife alındı");

        ArgumentCaptor<EmailEvent> emailCaptor = ArgumentCaptor.forClass(EmailEvent.class);
        verify(emailEventPublisher).publish(emailCaptor.capture());
        assertThat(emailCaptor.getValue().recipient()).isEqualTo(seller);
        ModerationSanctionEmailData data = (ModerationSanctionEmailData) emailCaptor.getValue().data();
        assertThat(data.getAdminNotes()).isEqualTo("Sahte ürün şüphesi nedeniyle pasife alındı");
        assertThat(data.getListingTitle()).contains("LST-1001");
    }

    /** INACTIVE is republishable by the seller, so a sold or deleted listing must not get there. */
    @ParameterizedTest
    @EnumSource(value = ListingStatus.class, names = {"DRAFT", "SOLD", "DELETED"})
    void deactivateListing_leavesListingsThatAreNotActiveAlone(ListingStatus status) {
        ListingRepository listingRepository = mock(ListingRepository.class);
        ComplaintRepository complaintRepository = mock(ComplaintRepository.class);
        EmailEventPublisher emailEventPublisher = mock(EmailEventPublisher.class);
        AdminListingService service = new AdminListingService(listingRepository, complaintRepository,
                emailEventPublisher, new ComplaintModerationProperties(), mock(AuditLogService.class),
                new ListingModerationService(listingRepository, mock(SellerListingsCacheVersion.class)));
        Listing listing = new SportsListing();
        listing.setId(UUID.randomUUID());
        listing.setStatus(status);
        when(listingRepository.findById(listing.getId())).thenReturn(Optional.of(listing));

        assertThatThrownBy(() -> service.deactivateListing(listing.getId(), "sebep", new AdminAccount()))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo("ADMIN_LISTING_NOT_ACTIVE");

        assertThat(listing.getStatus()).isEqualTo(status);
        verifyNoInteractions(complaintRepository, emailEventPublisher);
    }
}
