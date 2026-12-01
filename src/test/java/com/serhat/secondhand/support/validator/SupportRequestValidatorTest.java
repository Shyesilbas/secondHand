package com.serhat.secondhand.support.validator;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.order.repository.OrderRepository;
import com.serhat.secondhand.payment.entity.Payment;
import com.serhat.secondhand.payment.repository.PaymentRepository;
import com.serhat.secondhand.support.dto.CreateSupportRequestRequest;
import com.serhat.secondhand.support.entity.SupportCategory;
import com.serhat.secondhand.support.entity.SupportSubjectType;
import com.serhat.secondhand.support.repository.SupportRequestRepository;
import com.serhat.secondhand.support.util.SupportErrorCodes;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.entity.UserSanction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionSource;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import com.serhat.secondhand.user.domain.repository.UserSanctionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class SupportRequestValidatorTest {

    private static final String MSG = "Kargo bir haftadir gelmedi, yardim lutfen";

    private OrderRepository orderRepository;
    private PaymentRepository paymentRepository;
    private SupportRequestRepository supportRequestRepository;
    private SupportRequestValidator validator;

    private final User buyer = User.builder().id(1L).build();
    private final User sellerA = User.builder().id(2L).build();
    private final User sellerB = User.builder().id(3L).build();
    private Order order;

    private UserSanctionRepository sanctionRepository;

    @BeforeEach
    void setUp() {
        orderRepository = mock(OrderRepository.class);
        paymentRepository = mock(PaymentRepository.class);
        supportRequestRepository = mock(SupportRequestRepository.class);
        sanctionRepository = mock(UserSanctionRepository.class);
        validator = new SupportRequestValidator(orderRepository, paymentRepository, supportRequestRepository,
                sanctionRepository);

        order = Order.builder().id(50L).user(buyer).orderItems(new ArrayList<>()).build();
        order.getOrderItems().add(OrderItem.builder().id(501L).order(order).seller(sellerA).build());
        order.getOrderItems().add(OrderItem.builder().id(502L).order(order).seller(sellerB).build());
        when(orderRepository.findByIdWithOrderItemsAndSellers(50L)).thenReturn(Optional.of(order));
    }

    private static CreateSupportRequestRequest orderRequest(List<Long> items) {
        return new CreateSupportRequestRequest(SupportSubjectType.ORDER, 50L, null, null, items,
                SupportCategory.DELIVERY_ISSUE, MSG);
    }

    @Test
    void buyerMustChooseLinesOnMultiLineOrderAndMayPickAny() {
        assertThat(validator.resolve(1L, orderRequest(null)).getErrorCode())
                .isEqualTo(SupportErrorCodes.SUPPORT_ITEMS_REQUIRED.getCode());

        Result<SupportRequestValidator.ResolvedSubject> ok = validator.resolve(1L, orderRequest(List.of(501L, 502L)));
        assertThat(ok.isError()).isFalse();
        assertThat(ok.getData().orderItemIds()).containsExactly(501L, 502L);
    }

    @Test
    void sellerOnlySeesOwnLineAndItIsPickedByDefault() {
        Result<SupportRequestValidator.ResolvedSubject> own = validator.resolve(2L, orderRequest(null));
        assertThat(own.getData().orderItemIds()).containsExactly(501L);

        assertThat(validator.resolve(2L, orderRequest(List.of(502L))).getErrorCode())
                .isEqualTo(SupportErrorCodes.SUPPORT_ITEM_NOT_IN_ORDER.getCode());
    }

    @Test
    void strangerAndDuplicateOpenRequestAreRejected() {
        assertThat(validator.resolve(99L, orderRequest(List.of(501L))).getErrorCode())
                .isEqualTo(SupportErrorCodes.SUPPORT_SUBJECT_NOT_OWNED.getCode());

        when(supportRequestRepository.existsByUser_IdAndOrder_IdAndStatusIn(eq(1L), eq(50L), any())).thenReturn(true);
        assertThat(validator.resolve(1L, orderRequest(List.of(501L))).getErrorCode())
                .isEqualTo(SupportErrorCodes.SUPPORT_REQUEST_ALREADY_OPEN.getCode());
    }

    @Test
    void paymentInheritsItsOwnLineAndPaymentWithoutOrderTakesNoLines() {
        UUID paymentId = UUID.randomUUID();
        Payment linked = Payment.builder().id(paymentId).fromUser(buyer).toUser(sellerB)
                .orderId(order.getExternalId()).orderItemId(502L).build();
        when(paymentRepository.findById(paymentId)).thenReturn(Optional.of(linked));
        when(orderRepository.findByExternalIdWithOrderItemsAndSellers(order.getExternalId())).thenReturn(Optional.of(order));

        var request = new CreateSupportRequestRequest(SupportSubjectType.PAYMENT, null, paymentId, null, null,
                SupportCategory.PAYMENT_ISSUE, MSG);
        var resolved = validator.resolve(1L, request);
        assertThat(resolved.getData().orderItemIds()).containsExactly(502L);
        assertThat(resolved.getData().order()).isSameAs(order);

        UUID feeId = UUID.randomUUID();
        Payment fee = Payment.builder().id(feeId).fromUser(buyer).build();
        when(paymentRepository.findById(feeId)).thenReturn(Optional.of(fee));
        var withItems = new CreateSupportRequestRequest(SupportSubjectType.PAYMENT, null, feeId, null, List.of(501L),
                SupportCategory.PAYMENT_ISSUE, MSG);
        assertThat(validator.resolve(1L, withItems).getErrorCode())
                .isEqualTo(SupportErrorCodes.SUPPORT_ITEMS_NOT_ALLOWED.getCode());
        var bare = new CreateSupportRequestRequest(SupportSubjectType.PAYMENT, null, feeId, null, null,
                SupportCategory.PAYMENT_ISSUE, MSG);
        assertThat(validator.resolve(1L, bare).getData().orderItemIds()).isEmpty();

        assertThat(validator.resolve(77L, bare).getErrorCode())
                .isEqualTo(SupportErrorCodes.SUPPORT_SUBJECT_NOT_OWNED.getCode());
    }

    @Test
    void paymentOnMultiLineOrderWithoutOwnLineMayStayAboutThePayment() {
        UUID paymentId = UUID.randomUUID();
        Payment whole = Payment.builder().id(paymentId).fromUser(buyer).orderId(order.getExternalId()).build();
        when(paymentRepository.findById(paymentId)).thenReturn(Optional.of(whole));
        when(orderRepository.findByExternalIdWithOrderItemsAndSellers(order.getExternalId())).thenReturn(Optional.of(order));

        var request = new CreateSupportRequestRequest(SupportSubjectType.PAYMENT, null, paymentId, null, null,
                SupportCategory.PAYMENT_ISSUE, MSG);
        var resolved = validator.resolve(1L, request);
        assertThat(resolved.isError()).isFalse();
        assertThat(resolved.getData().orderItemIds()).isEmpty();
        assertThat(resolved.getData().order()).isSameAs(order);
    }

    private static UserSanction sanction(User owner, SanctionSource source, SanctionStatus status) {
        return UserSanction.builder().id(UUID.randomUUID()).sanctionNo("SNC-2026-0001").user(owner)
                .source(source).status(status).build();
    }

    private static CreateSupportRequestRequest appeal(UUID sanctionId) {
        return new CreateSupportRequestRequest(SupportSubjectType.SANCTION, null, null, sanctionId, null,
                SupportCategory.SANCTION_APPEAL, MSG);
    }

    @Test
    void userMayAppealOwnRunningAdminSanctionOnce() {
        UserSanction own = sanction(buyer, SanctionSource.ADMIN, SanctionStatus.ACTIVE);
        when(sanctionRepository.findById(own.getId())).thenReturn(Optional.of(own));

        var resolved = validator.resolve(buyer.getId(), appeal(own.getId()));
        assertThat(resolved.isSuccess()).isTrue();
        assertThat(resolved.getData().sanction()).isSameAs(own);
        assertThat(resolved.getData().orderItemIds()).isEmpty();

        when(supportRequestRepository.existsByUser_IdAndSanction_IdAndStatusIn(eq(buyer.getId()), eq(own.getId()), any()))
                .thenReturn(true);
        assertThat(validator.resolve(buyer.getId(), appeal(own.getId())).getErrorCode())
                .isEqualTo(SupportErrorCodes.SUPPORT_REQUEST_ALREADY_OPEN.getCode());
    }

    @Test
    void complaintEndedOrForeignSanctionCannotBeAppealedHere() {
        UserSanction complaint = sanction(buyer, SanctionSource.COMPLAINT, SanctionStatus.ACTIVE);
        UserSanction lifted = sanction(buyer, SanctionSource.ADMIN, SanctionStatus.LIFTED);
        UserSanction foreign = sanction(sellerA, SanctionSource.ADMIN, SanctionStatus.ACTIVE);
        for (UserSanction s : List.of(complaint, lifted, foreign)) {
            when(sanctionRepository.findById(s.getId())).thenReturn(Optional.of(s));
        }

        assertThat(validator.resolve(buyer.getId(), appeal(complaint.getId())).getErrorCode())
                .isEqualTo(SupportErrorCodes.SUPPORT_SANCTION_NOT_APPEALABLE.getCode());
        assertThat(validator.resolve(buyer.getId(), appeal(lifted.getId())).getErrorCode())
                .isEqualTo(SupportErrorCodes.SUPPORT_SANCTION_NOT_APPEALABLE.getCode());
        assertThat(validator.resolve(buyer.getId(), appeal(foreign.getId())).getErrorCode())
                .isEqualTo(SupportErrorCodes.SUPPORT_SUBJECT_NOT_OWNED.getCode());
    }
}
