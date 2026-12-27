package com.serhat.secondhand.favorite.domain.mapper;

import com.serhat.secondhand.favorite.domain.dto.FavoriteDto;
import com.serhat.secondhand.favorite.domain.entity.Favorite;
import com.serhat.secondhand.listing.domain.mapper.ListingMapper;
import org.mapstruct.Context;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.ReportingPolicy;

import java.util.Map;
import java.util.UUID;

@Mapper(componentModel = "spring", uses = {ListingMapper.class}, unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface FavoriteMapper {

    @Mapping(target = "userId", source = "user.id")
    @Mapping(target = "listing", source = "listing")
    FavoriteDto toDto(Favorite favorite);

    /** For lists: {@code stock} holds the quantities of all listings, read with one query. */
    @Mapping(target = "userId", source = "user.id")
    @Mapping(target = "listing", expression = "java(listingMapper.toDynamicDto(favorite.getListing(), stock))")
    FavoriteDto toDto(Favorite favorite, @Context Map<UUID, Integer> stock);
}