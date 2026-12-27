package com.serhat.secondhand.campaign.api;

import com.serhat.secondhand.campaign.config.CampaignConfigProperties;
import com.serhat.secondhand.campaign.dto.CampaignDto;
import com.serhat.secondhand.campaign.dto.CreateCampaignRequest;
import com.serhat.secondhand.campaign.dto.UpdateCampaignRequest;
import com.serhat.secondhand.campaign.application.CampaignService;
import com.serhat.secondhand.campaign.util.CampaignErrorCodes;
import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import io.swagger.v3.oas.annotations.tags.Tag;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/seller/campaigns")
@RequiredArgsConstructor
@Validated
@Tag(name = "Campaign", description = "Campaign operations")
public class CampaignController {

    private final CampaignService campaignService;
    private final CampaignConfigProperties campaignConfigProperties;

    @PostMapping
    public ResponseEntity<CampaignDto> create(@Valid @RequestBody CreateCampaignRequest request, @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.ok(campaignService.create(currentUser.id(), request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<CampaignDto> update(@PathVariable UUID id, @Valid @RequestBody UpdateCampaignRequest request, @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.ok(campaignService.update(currentUser.id(), id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id, @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.noContent(campaignService.delete(currentUser.id(), id));
    }

    @GetMapping
    public ResponseEntity<Page<CampaignDto>> list(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(required = false) Integer size) {
        int resolvedSize = size != null ? size : campaignConfigProperties.getListDefaultSize();
        if (resolvedSize <= 0) {
            throw ResultResponses.fail(CampaignErrorCodes.CAMPAIGN_INVALID);
        }
        Pageable pageable = PageRequest.of(page, resolvedSize, Sort.by(Sort.Direction.DESC, "createdAt"));
        return ResponseEntity.ok(campaignService.listMyCampaigns(currentUser.id(), pageable));
    }
}


