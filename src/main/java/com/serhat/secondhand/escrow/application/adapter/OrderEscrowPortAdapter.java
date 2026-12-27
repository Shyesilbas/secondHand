package com.serhat.secondhand.escrow.application.adapter;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.escrow.application.CommissionService;
import com.serhat.secondhand.escrow.application.EscrowService;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;
import com.serhat.secondhand.order.application.port.OrderCommissionPort;
import com.serhat.secondhand.order.application.port.OrderEscrowPort;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Component
@RequiredArgsConstructor
public class OrderEscrowPortAdapter implements OrderEscrowPort, OrderCommissionPort {

    private final EscrowService escrowService;
    private final CommissionService commissionService;

    @Override
    public Result<Void> release(Order order) {
        return escrowService.release(order);
    }

    @Override
    public Result<Void> cancel(Order order, List<OrderItem> items) {
        return escrowService.cancel(order, items);
    }

    @Override
    public Result<Void> refund(Order order, List<OrderItem> items) {
        return escrowService.refund(order, items);
    }

    @Override
    public void refundShippingFee(Order order) {
        escrowService.refundShippingFee(order);
    }

    @Override
    public BigDecimal getPendingEscrowAmount(User seller) {
        return escrowService.getPendingEscrowAmount(seller);
    }

    @Override
    public Map<Long, BigDecimal> sumPendingAmountsByOrderIds(List<Long> orderIds, Long sellerId) {
        return escrowService.sumPendingAmountsByOrderIds(orderIds, sellerId);
    }

    @Override
    public Map<Long, SellerOrderEarnings> sellerEarningsByOrderIds(List<Long> orderIds, Long sellerId) {
        Map<Long, EscrowService.SellerEarnings> raw = escrowService.sellerEarningsByOrderIds(orderIds, sellerId);
        Map<Long, SellerOrderEarnings> result = new HashMap<>(raw.size());
        raw.forEach((orderId, e) -> result.put(orderId,
                new SellerOrderEarnings(e.gross(), e.commission(), e.shippingDeduction(), e.payout())));
        return result;
    }

    @Override
    public CommissionQuote quote(ListingType listingType, LocalDateTime orderCreatedAt, BigDecimal grossAmount) {
        var result = commissionService.quote(listingType, orderCreatedAt, grossAmount);
        return new CommissionQuote(result.amount(), result.ratePercent());
    }
}
