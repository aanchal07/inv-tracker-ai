package com.invtracker.api.dto;

import com.invtracker.domain.model.*;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * DTO for Asset entity.
 * Used for API responses and requests.
 */
@Data
@Builder
public class AssetDto {
    private UUID id;
    private String name;
    private String assetType;
    private String status;
    private String currency;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private String notes;
    
    // Current value from latest snapshot
    private BigDecimal currentValue;
    private LocalDate valueAsOf;
    
    // Type-specific details (flattened)
    // Stock
    private String ticker;
    private String exchange;
    
    // Mutual Fund
    private String fundHouse;
    private String schemeCode;
    private String schemeType;
    
    // Fixed Deposit
    private String bankName;
    private BigDecimal principal;
    private BigDecimal interestRate;
    private String compoundingFreq;
    private LocalDate startDate;
    private LocalDate maturityDate;
    private BigDecimal actualReceived;
    private BigDecimal tdsDeducted;
    private LocalDate closedDate;
    private BigDecimal maturityAmount;  // Calculated
    
    // Bank Account
    private String accountType;
    private String accountNumberHint;
    private String ifscCode;

    /**
     * Convert from Asset entity to DTO.
     */
    public static AssetDto fromEntity(Asset asset, ValueSnapshot latestSnapshot) {
        AssetDtoBuilder builder = AssetDto.builder()
            .id(asset.getId())
            .name(asset.getName())
            .assetType(asset.getAssetType().name())
            .status(asset.getStatus().name())
            .currency(asset.getCurrency())
            .createdAt(asset.getCreatedAt())
            .updatedAt(asset.getUpdatedAt())
            .notes(asset.getNotes());

        if (latestSnapshot != null) {
            builder.currentValue(latestSnapshot.getValueInr())
                   .valueAsOf(latestSnapshot.getRecordedDate());
        }

        // Add type-specific details
        switch (asset.getAssetType()) {
            case STOCK -> {
                StockDetails sd = asset.getStockDetails();
                if (sd != null) {
                    builder.ticker(sd.getTicker())
                           .exchange(sd.getExchange());
                }
            }
            case MUTUAL_FUND -> {
                MutualFundDetails mfd = asset.getMutualFundDetails();
                if (mfd != null) {
                    builder.fundHouse(mfd.getFundHouse())
                           .schemeCode(mfd.getSchemeCode())
                           .schemeType(mfd.getSchemeType());
                }
            }
            case FIXED_DEPOSIT -> {
                FixedDepositDetails fd = asset.getFixedDepositDetails();
                if (fd != null) {
                    builder.bankName(fd.getBankName())
                           .principal(fd.getPrincipal())
                           .interestRate(fd.getInterestRate())
                           .compoundingFreq(fd.getCompoundingFreq())
                           .startDate(fd.getStartDate())
                           .maturityDate(fd.getMaturityDate())
                           .actualReceived(fd.getActualReceived())
                           .tdsDeducted(fd.getTdsDeducted())
                           .closedDate(fd.getClosedDate());
                }
            }
            case BANK_ACCOUNT -> {
                BankAccountDetails ba = asset.getBankAccountDetails();
                if (ba != null) {
                    builder.bankName(ba.getBankName())
                           .accountType(ba.getAccountType())
                           .accountNumberHint(ba.getAccountNumberHint())
                           .ifscCode(ba.getIfscCode());
                }
            }
        }

        return builder.build();
    }
}

