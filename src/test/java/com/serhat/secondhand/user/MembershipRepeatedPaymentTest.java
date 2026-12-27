package com.serhat.secondhand.user;

import com.serhat.secondhand.core.config.AppConfigProperties;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.ewallet.application.EWalletService;
import com.serhat.secondhand.user.application.MembershipService;
import com.serhat.secondhand.user.application.port.MembershipPaymentPort;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.repository.UserRepository;
import com.serhat.secondhand.user.dto.MembershipUpgradeRequest;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class MembershipRepeatedPaymentTest {

    @Test
    void anAlreadyPaidKeyDoesNotStartAnotherPeriod() {
        User user = User.builder().id(7L).build();
        UserRepository users = mock(UserRepository.class);
        when(users.findById(7L)).thenReturn(Optional.of(user));
        MembershipPaymentPort payments = mock(MembershipPaymentPort.class);
        when(payments.hasCompletedPayment(7L, "old-key")).thenReturn(true);
        MembershipUpgradeRequest request = mock(MembershipUpgradeRequest.class);
        when(request.idempotencyKey()).thenReturn("old-key");
        MembershipService service = new MembershipService(users, payments,
                new AppConfigProperties(), mock(EWalletService.class));

        assertThatThrownBy(() -> service.upgradeToPremium(7L, request)).isInstanceOf(BusinessException.class);

        assertThat(user.isPremium()).isFalse();
        verify(users, never()).save(any());
        verify(payments, never()).executeUpgradePayment(any());
    }
}
