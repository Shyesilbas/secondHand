package com.serhat.secondhand.campaign.application;

import com.serhat.secondhand.listing.application.common.SellerListingsCacheVersion;
import com.serhat.secondhand.campaign.dto.CampaignDto;
import com.serhat.secondhand.campaign.dto.CreateCampaignRequest;
import com.serhat.secondhand.campaign.dto.UpdateCampaignRequest;
import com.serhat.secondhand.campaign.entity.Campaign;
import com.serhat.secondhand.campaign.mapper.CampaignMapper;
import com.serhat.secondhand.campaign.repository.CampaignRepository;
import com.serhat.secondhand.campaign.repository.projection.CampaignListProjection;
import com.serhat.secondhand.campaign.util.CampaignErrorCodes;
import com.serhat.secondhand.campaign.validator.CampaignValidator;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import com.serhat.secondhand.core.dto.PageRequests;
import com.serhat.secondhand.core.exception.BusinessException;

@Service
@RequiredArgsConstructor
@Transactional
public class CampaignService {

    private final CampaignRepository campaignRepository;
    private final UserService userService;
    private final CampaignValidator campaignValidator;
    private final CampaignMapper campaignMapper;

    // Seller listing pages are cached with campaign prices already applied (listing:userListings).
    @CacheEvict(cacheNames = SellerListingsCacheVersion.CACHE, key = "#userId")
    public Result<CampaignDto> create(Long userId, CreateCampaignRequest request) {
        Result<User> sellerResult = findSellerById(userId);
        if (sellerResult.isError()) return sellerResult.propagateError();
        User seller = sellerResult.getData();

        Campaign campaign = campaignMapper.fromCreateRequest(request, seller);

        Result<Void> validationResult = campaignValidator.validate(campaign, seller);
        if (validationResult.isError()) {
            return validationResult.propagateError();
        }
        
        return Result.success(campaignMapper.toDto(campaignRepository.save(campaign)));
    }

    // Seller listing pages are cached with campaign prices already applied (listing:userListings).
    @CacheEvict(cacheNames = SellerListingsCacheVersion.CACHE, key = "#userId")
    public Result<CampaignDto> update(Long userId, UUID id, UpdateCampaignRequest request) {
        Result<User> sellerResult = findSellerById(userId);
        if (sellerResult.isError()) return sellerResult.propagateError();
        User seller = sellerResult.getData();

        Result<Campaign> campaignResult = findOwnedCampaign(id, seller);
        if (campaignResult.isError()) return campaignResult.propagateError();
        Campaign campaign = campaignResult.getData();

        campaignMapper.applyUpdate(campaign, request);

        Result<Void> validationResult = campaignValidator.validate(campaign, seller);
        if (validationResult.isError()) {
            return validationResult.propagateError();
        }
        
        return Result.success(campaignMapper.toDto(campaignRepository.save(campaign)));
    }

    // Seller listing pages are cached with campaign prices already applied (listing:userListings).
    @CacheEvict(cacheNames = SellerListingsCacheVersion.CACHE, key = "#userId")
    public Result<Void> delete(Long userId, UUID id) {
        Result<User> sellerResult = findSellerById(userId);
        if (sellerResult.isError()) return sellerResult.propagateError();
        User seller = sellerResult.getData();

        Result<Campaign> campaignResult = findOwnedCampaign(id, seller);
        if (campaignResult.isError()) return campaignResult.propagateError();
        Campaign campaign = campaignResult.getData();
        
        campaignRepository.delete(campaign);
        return Result.success();
    }

    @Transactional(readOnly = true)
    public Page<CampaignDto> listMyCampaigns(Long userId, Pageable pageable) {
        Page<CampaignListProjection> page = campaignRepository.findPageSummaryBySellerId(userId, pageable);
        List<UUID> campaignIds = page.getContent().stream().map(CampaignListProjection::getId).toList();
        Map<UUID, Set<ListingType>> typesByCampaign = loadEligibleTypes(campaignIds);
        Map<UUID, Set<UUID>> listingIdsByCampaign = loadEligibleListingIds(campaignIds);
        return page.map(row -> campaignMapper.toDto(row,
                typesByCampaign.getOrDefault(row.getId(), Set.of()),
                listingIdsByCampaign.getOrDefault(row.getId(), Set.of())));
    }

    @Transactional(readOnly = true)
    public List<Campaign> loadActiveCampaignsForPublicRequest(List<Long> sellerIds) {
        if (sellerIds != null && sellerIds.size() > PageRequests.MAX_PAGE_SIZE) {
            throw new BusinessException(CampaignErrorCodes.TOO_MANY_SELLER_IDS);
        }
        return loadActiveCampaignsForSellers(sellerIds == null ? null : sellerIds.stream().distinct().toList());
    }

    @Transactional(readOnly = true)
    public List<Campaign> loadActiveCampaignsForSellers(List<Long> sellerIds) {
        if (sellerIds == null || sellerIds.isEmpty()) return List.of();

        List<Campaign> campaigns = campaignRepository.findAllActiveBySellerIds(sellerIds);
        if (campaigns.isEmpty()) {
            return campaigns;
        }
        // Loads both scopes into the managed campaigns, one query each. Never assign new sets here: callers such
        // as checkout run in a write transaction, and a replaced collection is deleted and inserted again on flush.
        campaignRepository.fetchEligibleTypes(campaigns);
        campaignRepository.fetchEligibleListingIds(campaigns);
        return campaigns;
    }

    private Result<Void> assertOwnedBySeller(Campaign campaign, User seller) {
        if (!campaign.getSeller().getId().equals(seller.getId())) {
            return Result.error(CampaignErrorCodes.CAMPAIGN_NOT_OWNED);
        }
        return Result.success();
    }

    private Result<Campaign> findCampaignById(UUID id) {
        return campaignRepository.findById(id)
                .map(Result::success)
                .orElse(Result.error(CampaignErrorCodes.CAMPAIGN_NOT_FOUND));
    }

    private Result<User> findSellerById(Long userId) {
        var sellerResult = userService.findById(userId);
        if (sellerResult.isError()) {
            return sellerResult.propagateError();
        }
        return Result.success(sellerResult.getData());
    }

    private Result<Campaign> findOwnedCampaign(UUID id, User seller) {
        Result<Campaign> campaignResult = findCampaignById(id);
        if (campaignResult.isError()) {
            return campaignResult;
        }
        Campaign campaign = campaignResult.getData();
        Result<Void> ownershipResult = assertOwnedBySeller(campaign, seller);
        if (ownershipResult.isError()) {
            return ownershipResult.propagateError();
        }
        return Result.success(campaign);
    }

    /** One batch query for all campaigns on the page; an empty id list skips the query. */
    private Map<UUID, Set<ListingType>> loadEligibleTypes(List<UUID> campaignIds) {
        Map<UUID, Set<ListingType>> typesByCampaign = new HashMap<>();
        if (campaignIds.isEmpty()) return typesByCampaign;
        campaignRepository.findEligibleTypesByCampaignIds(campaignIds)
                .forEach(row -> typesByCampaign
                        .computeIfAbsent(row.getCampaignId(), key -> new HashSet<>())
                        .add(row.getListingType()));
        return typesByCampaign;
    }

    private Map<UUID, Set<UUID>> loadEligibleListingIds(List<UUID> campaignIds) {
        Map<UUID, Set<UUID>> listingIdsByCampaign = new HashMap<>();
        if (campaignIds.isEmpty()) return listingIdsByCampaign;
        campaignRepository.findEligibleListingIdsByCampaignIds(campaignIds)
                .forEach(row -> listingIdsByCampaign
                        .computeIfAbsent(row.getCampaignId(), key -> new HashSet<>())
                        .add(row.getListingId()));
        return listingIdsByCampaign;
    }
}
