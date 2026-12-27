package com.serhat.secondhand.listing.application.books;

import com.serhat.secondhand.listing.application.common.SellerListingsCacheVersion;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.listing.application.category.AbstractListingService;
import com.serhat.secondhand.listing.application.common.ListingValidationService;
import com.serhat.secondhand.listing.application.filter.GenericListingFilterService;
import com.serhat.secondhand.listing.aspect.TrackPriceChange;
import com.serhat.secondhand.listing.domain.dto.request.books.BooksCreateRequest;
import com.serhat.secondhand.listing.domain.dto.request.books.BooksUpdateRequest;
import com.serhat.secondhand.listing.domain.dto.response.books.BooksListingDto;
import com.serhat.secondhand.listing.domain.dto.response.listing.BooksListingFilterDto;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingDto;
import com.serhat.secondhand.listing.domain.entity.BooksListing;
import com.serhat.secondhand.listing.domain.mapper.ListingMapper;
import com.serhat.secondhand.listing.domain.repository.books.BooksListingRepository;
import com.serhat.secondhand.listing.validation.books.BooksSpecValidator;
import com.serhat.secondhand.listing.validation.common.ListingValidationEngine;
import com.serhat.secondhand.inventory.application.InventoryService;
import com.serhat.secondhand.user.application.UserService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;
import org.springframework.cache.annotation.CacheEvict;

@Service
@Slf4j
public class BooksListingService extends AbstractListingService<BooksListing, BooksCreateRequest> {

    private final BooksListingRepository booksRepository;
    private final GenericListingFilterService<BooksListing, BooksListingFilterDto> genericFilterService;
    private final BooksFilterPredicateBuilder predicateBuilder;
    private final List<BooksSpecValidator> booksSpecValidators;
    private final BooksListingResolver booksListingResolver;
    private final BooksEditionSnapshotter editionSnapshotter;

    public BooksListingService(
            BooksListingRepository booksRepository,
            ListingValidationService listingValidationService,
            ListingMapper listingMapper,
            GenericListingFilterService<BooksListing, BooksListingFilterDto> genericFilterService,
            BooksFilterPredicateBuilder predicateBuilder,
            UserService userService,
            ListingValidationEngine listingValidationEngine,
            List<BooksSpecValidator> booksSpecValidators,
            BooksListingResolver booksListingResolver,
            BooksEditionSnapshotter editionSnapshotter,
            InventoryService inventoryService) {
        super(userService, listingValidationService, listingMapper, listingValidationEngine, inventoryService);
        this.booksRepository = booksRepository;
        this.genericFilterService = genericFilterService;
        this.predicateBuilder = predicateBuilder;
        this.booksSpecValidators = booksSpecValidators;
        this.booksListingResolver = booksListingResolver;
        this.editionSnapshotter = editionSnapshotter;
    }

    /** Transactional here, not only on createListing: the self-call skips the proxy and the edition's lazy work/authors fail. */
    @Transactional
    @CacheEvict(cacheNames = SellerListingsCacheVersion.CACHE, key = "#sellerId")
    public Result<UUID> createBooksListing(BooksCreateRequest request, Long sellerId) {
        return createListing(request, sellerId);
    }

    @Override
    protected String getListingType() {
        return "Books";
    }

    @Override
    protected BooksListing mapRequestToEntity(BooksCreateRequest request) {
        return listingMapper.toBooksEntity(request);
    }

    @Override
    protected boolean requiresQuantityValidation() {
        return true;
    }

    @Override
    protected Integer extractQuantity(BooksCreateRequest request) {
        return request.quantity();
    }

    @Override
    protected Result<BooksResolution> resolveEntities(BooksCreateRequest request) {
        return booksListingResolver.resolve(
                request.bookTypeId(),
                request.genreId(),
                request.languageId(),
                request.formatId(),
                request.conditionId(),
                request.editionId()
        );
    }

    @Override
    protected void applyResolution(BooksListing entity, Object resolution) {
        BooksResolution res = (BooksResolution) resolution;
        entity.setBookType(res.bookType());
        entity.setGenre(res.genre());
        entity.setLanguage(res.language());
        entity.setFormat(res.format());
        entity.setCondition(res.condition());
        entity.setEdition(res.edition());
    }

    /** Catalog facts of the picked edition win over what the client sent. */
    @Override
    protected Result<Void> preProcess(BooksListing entity, BooksCreateRequest request) {
        editionSnapshotter.apply(entity);
        return Result.success();
    }

    @Override
    protected Result<Void> validate(BooksListing entity) {
        return listingValidationEngine.cleanupAndValidate(entity, booksSpecValidators);
    }

    @Override
    protected BooksListing save(BooksListing entity) {
        return booksRepository.save(entity);
    }

    @Transactional
    @TrackPriceChange(reason = "Price updated via listing edit")
    @CacheEvict(cacheNames = SellerListingsCacheVersion.CACHE, key = "#currentUserId")
    public Result<Void> updateBooksListing(UUID id, BooksUpdateRequest request, Long currentUserId) {
        return standardUpdate(
                id, request, currentUserId,
                request.quantity(),
                booksRepository::findById,
                existing -> booksListingResolver.apply(
                        existing,
                        request.bookTypeId(),
                        request.genreId(),
                        request.languageId(),
                        request.formatId(),
                        request.conditionId(),
                        request.editionId()),
                (existing, req) -> listingMapper.updateBooks(existing, req),
                existing -> {
                    editionSnapshotter.apply(existing);
                    return listingValidationEngine.cleanupAndValidate(existing, booksSpecValidators);
                }
        );
    }

    @Transactional(readOnly = true)
    public BooksListingDto getBooksDetails(UUID id, Long viewerId) {
        return listingMapper.toBooksDto(requireVisible(booksRepository.findById(id), viewerId));
    }

    public Page<ListingDto> filterBooks(BooksListingFilterDto filters) {
        return genericFilterService.filter(filters, BooksListing.class, predicateBuilder);
    }
}
