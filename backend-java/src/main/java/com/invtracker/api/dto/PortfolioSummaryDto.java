package com.invtracker.api.dto;

import com.invtracker.domain.model.AssetType;
import com.invtracker.service.portfolio.PortfolioService.PortfolioSummary;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * DTO for portfolio summary response.
 */
@Data
@Builder
public class PortfolioSummaryDto {
    private BigDecimal totalValue;
    private String currency;
    private int totalAssets;
    private LocalDate lastUpdated;
    private List<TypeBreakdown> breakdown;

    @Data
    @Builder
    public static class TypeBreakdown {
        private String assetType;
        private BigDecimal value;
        private int count;
        private BigDecimal allocation;  // Percentage
    }

    public static PortfolioSummaryDto fromSummary(PortfolioSummary summary) {
        List<TypeBreakdown> breakdown = summary.getValueByType().entrySet().stream()
            .map(entry -> TypeBreakdown.builder()
                .assetType(entry.getKey().name())
                .value(entry.getValue())
                .count(summary.getCountByType().getOrDefault(entry.getKey(), 0))
                .allocation(summary.getAllocationByType().getOrDefault(entry.getKey(), BigDecimal.ZERO))
                .build())
            .collect(Collectors.toList());

        return PortfolioSummaryDto.builder()
            .totalValue(summary.getTotalValue().getAmount())
            .currency(summary.getTotalValue().getCurrency())
            .totalAssets(summary.getTotalAssets())
            .lastUpdated(summary.getLastUpdated())
            .breakdown(breakdown)
            .build();
    }
}

