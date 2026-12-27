package com.serhat.secondhand.listing.application.realestate;

import com.serhat.secondhand.listing.application.common.SellerListingsCacheVersion;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.listing.application.category.AbstractListingService;
import com.serhat.secondhand.listing.application.filter.GenericListingFilterService;
import com.serhat.secondhand.listing.application.common.ListingValidationService;
import com.serhat.secondhand.listing.aspect.TrackPriceChange;
import com.serhat.secondhand.listing.domain.dto.request.realestate.RealEstateCreateRequest;
import com.serhat.secondhand.listing.domain.dto.request.realestate.RealEstateUpdateRequest;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingDto;
import com.serhat.secondhand.listing.domain.dto.response.listing.RealEstateFilterDto;
import com.serhat.secondhand.listing.domain.dto.response.realestate.RealEstateListingDto;
import com.serhat.secondhand.listing.domain.entity.RealEstateListing;
import com.serhat.secondhand.listing.domain.mapper.ListingMapper;
import com.serhat.secondhand.listing.domain.repository.realestate.RealEstateRepository;
import com.serhat.secondhand.listing.validation.common.ListingValidationEngine;
import com.serhat.secondhand.listing.validation.realestate.RealEstateSpecValidator;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.inventory.application.InventoryService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.Objects;
import org.springframework.cache.annotation.CacheEvict;

@Service
@Slf4j
public class RealEstateListingService extends AbstractListingService<RealEstateListing, RealEstateCreateRequest> {

    private final RealEstateRepository realEstateRepository;
    private final GenericListingFilterService<RealEstateListing, RealEstateFilterDto> genericFilterService;
    private final RealEstateFilterPredicateBuilder predicateBuilder;
    private final List<RealEstateSpecValidator> realEstateSpecValidators;
    private final RealEstateListingResolver realEstateListingResolver;
    private final RealEstateLocationService realEstateLocationService;

    public RealEstateListingService(
            RealEstateRepository realEstateRepository,
            ListingValidationService listingValidationService,
            ListingMapper listingMapper,
            GenericListingFilterService<RealEstateListing, RealEstateFilterDto> genericFilterService,
            RealEstateFilterPredicateBuilder predicateBuilder,
            UserService userService,
            ListingValidationEngine listingValidationEngine,
            List<RealEstateSpecValidator> realEstateSpecValidators,
            RealEstateListingResolver realEstateListingResolver,
            RealEstateLocationService realEstateLocationService,
            InventoryService inventoryService) {
        super(userService, listingValidationService, listingMapper, listingValidationEngine, inventoryService);
        this.realEstateRepository = realEstateRepository;
        this.genericFilterService = genericFilterService;
        this.predicateBuilder = predicateBuilder;
        this.realEstateSpecValidators = realEstateSpecValidators;
        this.realEstateListingResolver = realEstateListingResolver;
        this.realEstateLocationService = realEstateLocationService;
    }

    @Transactional
    @CacheEvict(cacheNames = SellerListingsCacheVersion.CACHE, key = "#sellerId")
    public Result<UUID> createRealEstateListing(RealEstateCreateRequest request, Long sellerId) {
        return createListing(request, sellerId);
    }

    @Override
    protected String getListingType() {
        return "RealEstate";
    }

    @Override
    protected RealEstateListing mapRequestToEntity(RealEstateCreateRequest request) {
        return listingMapper.toRealEstateEntity(request);
    }

    @Override
    protected Result<RealEstateResolution> resolveEntities(RealEstateCreateRequest request) {
        return realEstateListingResolver.resolve(
                request.adTypeId(),
                request.realEstateTypeId(),
                request.heatingTypeId(),
                request.ownerTypeId(),
                request.buildingCondition()
        );
    }

    @Override
    protected void applyResolution(RealEstateListing entity, Object resolution) {
        RealEstateResolution res = (RealEstateResolution) resolution;
        entity.setAdType(res.adType());
        entity.setRealEstateType(res.realEstateType());
        entity.setHeatingType(res.heatingType());
        entity.setOwnerType(res.ownerType());
        entity.setBuildingCondition(res.buildingCondition());
    }

    @Override
    protected Result<Void> validate(RealEstateListing entity) {
        return listingValidationEngine.cleanupAndValidate(entity, realEstateSpecValidators);
    }

    @Override
    protected RealEstateListing save(RealEstateListing entity) {
        realEstateLocationService.placeIfMissing(entity);
        return realEstateRepository.save(entity);
    }

    @Override
    protected Integer extractQuantity(RealEstateCreateRequest request) {
        return null;
    }

    @Transactional
    @TrackPriceChange(reason = "Price updated via listing edit")
    @CacheEvict(cacheNames = SellerListingsCacheVersion.CACHE, key = "#currentUserId")
    public Result<Void> updateRealEstateListing(UUID id, RealEstateUpdateRequest request, Long currentUserId) {
        return standardUpdate(
                id, request, currentUserId,
                Optional.empty(),
                realEstateRepository::findById,
                existing -> realEstateListingResolver.apply(
                        existing,
                        request.adTypeId(),
                        request.realEstateTypeId(),
                        request.heatingTypeId(),
                        request.ownerTypeId(),
                        request.buildingCondition()),
                this::applyRequest,
                existing -> listingValidationEngine.cleanupAndValidate(existing, realEstateSpecValidators)
        );
    }

    /** A moved listing loses its old map point; {@link #save} places it again from the new neighborhood. */
    private void applyRequest(RealEstateListing existing, RealEstateUpdateRequest request) {
        String previousNeighborhood = existing.getNeighborhoodKey();
        listingMapper.updateRealEstate(existing, request);
        if (!Objects.equals(previousNeighborhood, existing.getNeighborhoodKey())) {
            existing.setLatitude(null);
            existing.setLongitude(null);
        }
    }

    public Page<ListingDto> filterRealEstate(RealEstateFilterDto filters) {
        return genericFilterService.filter(filters, RealEstateListing.class, predicateBuilder);
    }

    @Transactional(readOnly = true)
    public RealEstateListingDto getRealEstateDetails(UUID id, Long viewerId) {
        return listingMapper.toRealEstateDto(requireVisible(realEstateRepository.findById(id), viewerId));
    }
}
