package com.serhat.secondhand.order.repository;

import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.order.entity.OrderItemRefund;
import com.serhat.secondhand.order.repository.projection.OrderItemQuantitySum;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;

@Repository
public interface OrderItemRefundRepository extends JpaRepository<OrderItemRefund, Long> {

    @Query("SELECT COALESCE(SUM(oir.refundedQuantity), 0) FROM OrderItemRefund oir WHERE oir.orderItem = :orderItem")
    Integer sumRefundedQuantityByOrderItem(@Param("orderItem") OrderItem orderItem);

    @Query("SELECT new com.serhat.secondhand.order.repository.projection.OrderItemQuantitySum(oir.orderItem.id, SUM(oir.refundedQuantity)) " +
           "FROM OrderItemRefund oir WHERE oir.orderItem.id IN :orderItemIds GROUP BY oir.orderItem.id")
    List<OrderItemQuantitySum> findRefundedQuantitiesByOrderItemIds(@Param("orderItemIds") Collection<Long> orderItemIds);

    List<OrderItemRefund> findAllByOrderItemIdIn(Collection<Long> orderItemIds);
}
