package com.serhat.secondhand.payment.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ListingFeeConfigDto {
    

    private BigDecimal creationFee;
    

    private BigDecimal taxPercentage;

    private BigDecimal taxAmount;

    private BigDecimal totalCreationFee;

    /** Listing types that pay the creation fee; all other types pay commission on the sale. */
    private List<ListingType> feeBearingTypes;
}