package com.serhat.secondhand.cart.mapper;

import com.serhat.secondhand.cart.dto.CartDto;
import com.serhat.secondhand.cart.entity.Cart;
import com.serhat.secondhand.listing.domain.mapper.ListingMapper;
import org.mapstruct.Context;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.ReportingPolicy;

import java.util.Map;
import java.util.UUID;

@Mapper(componentModel = "spring", uses = ListingMapper.class, unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface CartMapper {

    @Mapping(target = "userId", source = "user.id")
    @Mapping(target = "listing", source = "listing")
    CartDto toDto(Cart cart);

    /** For lists: {@code stock} holds the quantities of all listings, read with one query. */
    @Mapping(target = "userId", source = "user.id")
    @Mapping(target = "listing", expression = "java(listingMapper.toDynamicDto(cart.getListing(), stock))")
    CartDto toDto(Cart cart, @Context Map<UUID, Integer> stock);
}
