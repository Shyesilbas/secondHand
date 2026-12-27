package com.serhat.secondhand.order.application.port;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.user.domain.entity.User;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

/** Outbound port for order lifecycle operations that coordinate with escrow without coupling to the escrow module. */
public interface OrderEscrowPort {

    record SellerOrderEarnings(
            BigDecimal gross,
            BigDecimal commission,
            BigDecimal shippingDeduction,
            BigDecimal payout
    ) {
    }

    Result<Void> release(Order order);

    Result<Void> cancel(Order order, List<OrderItem> items);

    Result<Void> refund(Order order, List<OrderItem> items);

    void refundShippingFee(Order order);

    BigDecimal getPendingEscrowAmount(User seller);

    Map<Long, BigDecimal> sumPendingAmountsByOrderIds(List<Long> orderIds, Long sellerId);

    Map<Long, SellerOrderEarnings> sellerEarningsByOrderIds(List<Long> orderIds, Long sellerId);
}
