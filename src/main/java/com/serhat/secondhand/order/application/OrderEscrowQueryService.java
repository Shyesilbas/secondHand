package com.serhat.secondhand.order.application;

import com.serhat.secondhand.order.application.port.OrderEscrowPort;
import com.serhat.secondhand.user.application.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

@Service
@RequiredArgsConstructor
public class OrderEscrowQueryService {

    private final OrderEscrowPort orderEscrowPort;
    private final UserService userService;

    @Transactional(readOnly = true)
    public BigDecimal getPendingEscrowAmount(Long sellerId) {
        var sellerResult = userService.findById(sellerId);
        if (sellerResult.isError()) {
            return BigDecimal.ZERO;
        }
        return orderEscrowPort.getPendingEscrowAmount(sellerResult.getData());
    }
}
