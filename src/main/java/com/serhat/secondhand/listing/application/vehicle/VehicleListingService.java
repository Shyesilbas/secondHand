package com.serhat.secondhand.listing.application.vehicle;

import com.serhat.secondhand.listing.application.common.SellerListingsCacheVersion;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.listing.application.category.AbstractListingService;
import com.serhat.secondhand.listing.application.filter.GenericListingFilterService;
import com.serhat.secondhand.listing.application.common.ListingValidationService;
import com.serhat.secondhand.listing.aspect.TrackPriceChange;
import com.serhat.secondhand.listing.domain.dto.request.vehicle.VehicleCreateRequest;
import com.serhat.secondhand.listing.domain.dto.request.vehicle.VehicleUpdateRequest;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingDto;
import com.serhat.secondhand.listing.domain.dto.response.listing.VehicleListingFilterDto;
import com.serhat.secondhand.listing.domain.dto.response.vehicle.VehicleListingDto;
import com.serhat.secondhand.listing.domain.entity.VehicleListing;
import com.serhat.secondhand.listing.domain.mapper.ListingMapper;
import com.serhat.secondhand.listing.domain.repository.vehicle.VehicleListingRepository;
import com.serhat.secondhand.listing.validation.common.ListingValidationEngine;
import com.serhat.secondhand.listing.validation.vehicle.VehicleSpecValidator;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.inventory.application.InventoryService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.cache.annotation.CacheEvict;

@Service
@Slf4j
public class VehicleListingService extends AbstractListingService<VehicleListing, VehicleCreateRequest> {

    private final VehicleListingRepository vehicleRepository;
    private final GenericListingFilterService<VehicleListing, VehicleListingFilterDto> genericFilterService;
    private final VehicleFilterPredicateBuilder predicateBuilder;
    private final List<VehicleSpecValidator> vehicleSpecValidators;
    private final VehicleListingResolver vehicleListingResolver;
    private final VehicleSpecSnapshotter vehicleSpecSnapshotter;

    public VehicleListingService(
            VehicleListingRepository vehicleRepository,
            ListingValidationService listingValidationService,
            ListingMapper listingMapper,
            GenericListingFilterService<VehicleListing, VehicleListingFilterDto> genericFilterService,
            VehicleFilterPredicateBuilder predicateBuilder,
            UserService userService,
            ListingValidationEngine listingValidationEngine,
            List<VehicleSpecValidator> vehicleSpecValidators,
            VehicleListingResolver vehicleListingResolver,
            VehicleSpecSnapshotter vehicleSpecSnapshotter,
            InventoryService inventoryService) {
        super(userService, listingValidationService, listingMapper, listingValidationEngine, inventoryService);
        this.vehicleRepository = vehicleRepository;
        this.genericFilterService = genericFilterService;
        this.predicateBuilder = predicateBuilder;
        this.vehicleSpecValidators = vehicleSpecValidators;
        this.vehicleListingResolver = vehicleListingResolver;
        this.vehicleSpecSnapshotter = vehicleSpecSnapshotter;
    }

    /** Transactional here, not only on createListing: the self-call skips the proxy and catalog entities load lazily. */
    @Transactional
    @CacheEvict(cacheNames = SellerListingsCacheVersion.CACHE, key = "#sellerId")
    public Result<UUID> createVehicleListing(VehicleCreateRequest request, Long sellerId) {
        return createListing(request, sellerId);
    }

    @Override
    protected String getListingType() {
        return "Vehicle";
    }

    @Override
    protected VehicleListing mapRequestToEntity(VehicleCreateRequest request) {
        return listingMapper.toVehicleEntity(request);
    }

    @Override
    protected Result<VehicleResolution> resolveEntities(VehicleCreateRequest request) {
        return vehicleListingResolver.resolve(
                request.vehicleTypeId(),
                request.brandId(),
                request.vehicleModelId(),
                request.vehicleGenerationId(),
                request.vehicleTrimId(),
                request.vehicleVersionId()
        );
    }

    @Override
    protected void applyResolution(VehicleListing entity, Object resolution) {
        VehicleResolution res = (VehicleResolution) resolution;
        entity.setVehicleType(res.type());
        entity.setBrand(res.brand());
        entity.setModel(res.model());
        entity.setGeneration(res.generation());
        entity.setTrim(res.trim());
        entity.setVehicleVersion(res.version());
    }

    /** Specs of a picked catalog version win over what the client sent. */
    @Override
    protected Result<Void> preProcess(VehicleListing entity, VehicleCreateRequest request) {
        vehicleSpecSnapshotter.apply(entity);
        return Result.success();
    }

    @Override
    protected Result<Void> validate(VehicleListing entity) {
        return listingValidationEngine.cleanupAndValidate(entity, vehicleSpecValidators);
    }

    @Override
    protected VehicleListing save(VehicleListing entity) {
        return vehicleRepository.save(entity);
    }

    @Override
    protected Integer extractQuantity(VehicleCreateRequest request) {
        return null;
    }

    @Transactional
    @TrackPriceChange(reason = "Price updated via listing edit")
    @CacheEvict(cacheNames = SellerListingsCacheVersion.CACHE, key = "#currentUserId")
    public Result<Void> updateVehicleListing(UUID id, VehicleUpdateRequest request, Long currentUserId) {
        return standardUpdate(
                id, request, currentUserId,
                Optional.empty(),
                vehicleRepository::findById,
                existing -> vehicleListingResolver.apply(
                        existing,
                        request.vehicleTypeId(),
                        request.brandId(),
                        request.vehicleModelId(),
                        request.vehicleGenerationId(),
                        request.vehicleTrimId(),
                        request.vehicleVersionId()),
                (existing, req) -> listingMapper.updateVehicle(existing, req),
                existing -> {
                    vehicleSpecSnapshotter.apply(existing);
                    return listingValidationEngine.cleanupAndValidate(existing, vehicleSpecValidators);
                }
        );
    }

    @Transactional(readOnly = true)
    public VehicleListingDto getVehicleDetails(UUID id, Long viewerId) {
        return listingMapper.toVehicleDto(requireVisible(vehicleRepository.findById(id), viewerId));
    }

    public Page<ListingDto> filterVehicles(VehicleListingFilterDto filters) {
        return genericFilterService.filter(filters, VehicleListing.class, predicateBuilder);
    }
}
