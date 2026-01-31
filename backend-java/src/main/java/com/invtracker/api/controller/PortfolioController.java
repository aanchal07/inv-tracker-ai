package com.invtracker.api.controller;

import com.invtracker.api.dto.PortfolioSummaryDto;
import com.invtracker.api.dto.XirrResultDto;
import com.invtracker.service.portfolio.PortfolioService;
import com.invtracker.service.portfolio.PortfolioService.AssetDistributionItem;
import com.invtracker.service.portfolio.PortfolioService.PortfolioHistoryPoint;
import com.invtracker.service.portfolio.PortfolioService.PortfolioSummary;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * REST controller for portfolio-level operations.
 */
@RestController
@RequestMapping("/api/portfolio")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Portfolio", description = "Portfolio summary and analysis endpoints")
public class PortfolioController {

    private final PortfolioService portfolioService;

    @GetMapping("/summary")
    @Operation(summary = "Get portfolio summary with breakdown by asset type")
    public ResponseEntity<PortfolioSummaryDto> getPortfolioSummary() {
        PortfolioSummary summary = portfolioService.getPortfolioSummary();
        return ResponseEntity.ok(PortfolioSummaryDto.fromSummary(summary));
    }

    @GetMapping("/history")
    @Operation(summary = "Get portfolio value history for charting")
    public ResponseEntity<List<Map<String, Object>>> getPortfolioHistory(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate) {
        
        List<PortfolioHistoryPoint> history = portfolioService.getPortfolioHistory(startDate, endDate);
        
        List<Map<String, Object>> response = history.stream()
            .map(point -> Map.<String, Object>of(
                "date", point.getDate().toString(),
                "value", point.getTotalValue().getAmount()
            ))
            .collect(Collectors.toList());

        return ResponseEntity.ok(response);
    }

    @GetMapping("/distribution")
    @Operation(summary = "Get asset distribution for pie chart")
    public ResponseEntity<List<Map<String, Object>>> getAssetDistribution() {
        List<AssetDistributionItem> distribution = portfolioService.getAssetDistribution();
        
        List<Map<String, Object>> response = distribution.stream()
            .map(item -> Map.<String, Object>of(
                "assetId", item.getAssetId().toString(),
                "assetName", item.getAssetName(),
                "assetType", item.getAssetType().name(),
                "value", item.getValue().getAmount(),
                "percentage", item.getPercentage()
            ))
            .collect(Collectors.toList());

        return ResponseEntity.ok(response);
    }

    @GetMapping("/xirr")
    @Operation(summary = "Calculate portfolio XIRR (annualized returns)")
    public ResponseEntity<XirrResultDto> getPortfolioXirr() {
        try {
            var result = portfolioService.calculatePortfolioXirr();
            return ResponseEntity.ok(XirrResultDto.fromResult(result));
        } catch (IllegalStateException e) {
            log.warn("Cannot calculate portfolio XIRR: {}", e.getMessage());
            return ResponseEntity.badRequest().build();
        }
    }

    @GetMapping("/xirr/{assetId}")
    @Operation(summary = "Calculate XIRR for a specific asset")
    public ResponseEntity<XirrResultDto> getAssetXirr(@PathVariable UUID assetId) {
        try {
            var result = portfolioService.calculateAssetXirr(assetId);
            return ResponseEntity.ok(XirrResultDto.fromResult(result));
        } catch (IllegalStateException e) {
            log.warn("Cannot calculate XIRR for asset {}: {}", assetId, e.getMessage());
            return ResponseEntity.badRequest().build();
        }
    }

    @PostMapping("/refresh-cash-flows")
    @Operation(summary = "Refresh inferred cash flows for XIRR calculation")
    public ResponseEntity<Map<String, String>> refreshCashFlows() {
        portfolioService.refreshInferredCashFlows();
        return ResponseEntity.ok(Map.of("message", "Cash flows refreshed successfully"));
    }

    @GetMapping("/chart-data")
    @Operation(summary = "Get chart data for frontend visualization")
    public ResponseEntity<Map<String, Object>> getChartData(
            @RequestParam(defaultValue = "90") int days) {
        
        LocalDate endDate = LocalDate.now();
        LocalDate startDate = endDate.minusDays(days);
        
        // Portfolio history
        List<PortfolioHistoryPoint> history = portfolioService.getPortfolioHistory(startDate, endDate);
        
        // Distribution
        List<AssetDistributionItem> distribution = portfolioService.getAssetDistribution();
        
        // Summary
        PortfolioSummary summary = portfolioService.getPortfolioSummary();

        return ResponseEntity.ok(Map.of(
            "history", history.stream()
                .map(p -> Map.of(
                    "date", p.getDate().toString(),
                    "value", p.getTotalValue().getAmount()
                ))
                .collect(Collectors.toList()),
            "distribution", distribution.stream()
                .map(d -> Map.of(
                    "name", d.getAssetName(),
                    "type", d.getAssetType().name(),
                    "value", d.getValue().getAmount(),
                    "percentage", d.getPercentage()
                ))
                .collect(Collectors.toList()),
            "summary", Map.of(
                "totalValue", summary.getTotalValue().getAmount(),
                "totalAssets", summary.getTotalAssets(),
                "lastUpdated", summary.getLastUpdated() != null ? summary.getLastUpdated().toString() : null
            )
        ));
    }
}

