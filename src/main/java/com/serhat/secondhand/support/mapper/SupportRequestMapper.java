package com.serhat.secondhand.support.mapper;

import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.support.dto.SupportRequestDto;
import com.serhat.secondhand.support.dto.SupportRequestItemDto;
import com.serhat.secondhand.support.entity.SupportRequest;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;
import java.util.Objects;

@Component
public class SupportRequestMapper {

    /** {@code itemsById} must hold the request's order lines with listing and seller loaded. */
    public SupportRequestDto toDto(SupportRequest request, Map<Long, OrderItem> itemsById, boolean includeSellerEmail) {
        return new SupportRequestDto(
                request.getId(),
                request.getRequestNo(),
                request.getSubjectType(),
                request.getOrder() != null ? request.getOrder().getId() : null,
                request.getOrder() != null ? request.getOrder().getOrderNumber() : null,
                request.getPayment() != null ? request.getPayment().getId() : null,
                request.getSanction() != null ? request.getSanction().getId() : null,
                request.getSanction() != null ? request.getSanction().getSanctionNo() : null,
                toItems(request, itemsById, includeSellerEmail),
                request.getCategory(),
                request.getMessage(),
                request.getStatus(),
                request.getAdminResponse(),
                request.getCreatedAt(),
                request.getResolvedAt()
        );
    }

    public List<SupportRequestItemDto> toItems(SupportRequest request, Map<Long, OrderItem> itemsById,
                                               boolean includeSellerEmail) {
        return request.getOrderItemIds().stream()
                .map(itemsById::get)
                .filter(Objects::nonNull)
                .map(item -> new SupportRequestItemDto(
                        item.getId(),
                        item.getListing() != null ? item.getListing().getId() : null,
                        item.getListing() != null ? item.getListing().getListingNo() : null,
                        item.getListing() != null ? item.getListing().getTitle() : null,
                        item.getSeller() != null ? item.getSeller().getId() : null,
                        includeSellerEmail && item.getSeller() != null ? item.getSeller().getEmail() : null,
                        item.getQuantity(),
                        item.getTotalPrice()))
                .toList();
    }
}
