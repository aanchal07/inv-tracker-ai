package com.invtracker.api.dto;

import com.invtracker.domain.model.ValueSnapshot;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * DTO for ValueSnapshot entity.
 */
@Data
@Builder
public class SnapshotDto {
    private UUID id;
    private UUID assetId;
    private LocalDate recordedDate;
    
    // Raw inputs
    private BigDecimal balance;
    private BigDecimal quantity;
    private BigDecimal unitPriceUsd;
    private BigDecimal exchangeRate;
    private BigDecimal units;
    private BigDecimal navInr;
    private BigDecimal fdCurrentValue;
    
    // Computed value
    private BigDecimal valueInr;
    
    // XIRR helper
    private BigDecimal externalCashFlow;
    
    // Metadata
    private String notes;
    private LocalDateTime createdAt;

    public static SnapshotDto fromEntity(ValueSnapshot snapshot) {
        return SnapshotDto.builder()
            .id(snapshot.getId())
            .assetId(snapshot.getAssetId())
            .recordedDate(snapshot.getRecordedDate())
            .balance(snapshot.getBalance())
            .quantity(snapshot.getQuantity())
            .unitPriceUsd(snapshot.getUnitPriceUsd())
            .exchangeRate(snapshot.getExchangeRate())
            .units(snapshot.getUnits())
            .navInr(snapshot.getNavInr())
            .fdCurrentValue(snapshot.getFdCurrentValue())
            .valueInr(snapshot.getValueInr())
            .externalCashFlow(snapshot.getExternalCashFlow())
            .notes(snapshot.getNotes())
            .createdAt(snapshot.getCreatedAt())
            .build();
    }
}

