package com.serhat.secondhand.campaign;

import com.serhat.secondhand.campaign.application.CampaignService;
import com.serhat.secondhand.campaign.dto.UpdateCampaignRequest;
import com.serhat.secondhand.campaign.entity.Campaign;
import com.serhat.secondhand.campaign.mapper.CampaignMapper;
import com.serhat.secondhand.campaign.repository.CampaignRepository;
import com.serhat.secondhand.campaign.util.CampaignErrorCodes;
import com.serhat.secondhand.campaign.validator.CampaignValidator;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.testsupport.RecordingTransactions;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.user.domain.entity.User;
import org.junit.jupiter.api.Test;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** The campaign is managed, so a rejected edit was written on commit although the answer was an error. */
class CampaignUpdateRollbackTest {

    @Test
    void rejectedUpdate_rollsBack() {
        CampaignRepository repository = mock(CampaignRepository.class);
        UserService users = mock(UserService.class);
        CampaignValidator validator = mock(CampaignValidator.class);
        User seller = User.builder().id(7L).build();
        UUID id = UUID.randomUUID();
        when(users.findById(7L)).thenReturn(Result.success(seller));
        when(repository.findById(id)).thenReturn(Optional.of(Campaign.builder().id(id).seller(seller).build()));
        when(validator.validate(any(), any())).thenReturn(Result.error(CampaignErrorCodes.CAMPAIGN_INVALID));
        RecordingTransactions transactions = new RecordingTransactions();
        CampaignService service = transactions.proxy(new CampaignService(repository, users, validator, new CampaignMapper()));

        Result<?> result = service.update(7L, id, new UpdateCampaignRequest());

        assertThat(result.getErrorCode()).isEqualTo(CampaignErrorCodes.CAMPAIGN_INVALID.getCode());
        assertThat(transactions.rollbacks()).isEqualTo(1);
        assertThat(transactions.commits()).isZero();
    }
}
