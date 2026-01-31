package com.invtracker.api.controller;

import com.invtracker.domain.model.Asset;
import com.invtracker.domain.model.AssetType;
import com.invtracker.domain.model.ValueSnapshot;
import com.invtracker.domain.repository.ValueSnapshotRepository;
import com.invtracker.service.portfolio.AssetService;
import com.invtracker.service.portfolio.PortfolioService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

/**
 * REST controller providing legacy API compatibility.
 * 
 * This controller provides endpoints that match the old Node.js backend's
 * API format for seamless frontend integration.
 */
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Legacy", description = "Legacy API compatibility endpoints")
public class LegacySummaryController {

    private final AssetService assetService;
    private final PortfolioService portfolioService;
    private final ValueSnapshotRepository snapshotRepository;

    /**
     * Get portfolio summary in the legacy format expected by the frontend.
     * 
     * Returns:
     * - totalValue: Total portfolio value
     * - totalAssets: Number of assets
     * - bestPerformer: Asset with highest value
     * - assets: All assets in frontend format
     * - transactions: Recent snapshots as transaction-like objects
     * - distribution: Value distribution by asset type
     */
    @GetMapping("/summary")
    @Operation(summary = "Get portfolio summary (legacy format)")
    public ResponseEntity<Map<String, Object>> getLegacySummary() {
        // Get all active assets with details
        List<Asset> assets = assetService.getAllActiveAssetsWithDetails();
        
        // Get portfolio summary
        var portfolioSummary = portfolioService.getPortfolioSummary();
        
        // Transform assets to frontend format
        List<Map<String, Object>> assetsList = assets.stream()
            .map(this::transformAssetToLegacyFormat)
            .collect(Collectors.toList());
        
        // Find best performer (asset with highest current value)
        Map<String, Object> bestPerformer = findBestPerformer(assets);
        
        // Get recent snapshots as "transactions"
        List<Map<String, Object>> transactions = getRecentSnapshotsAsTransactions(100);
        
        // Get distribution by asset type
        List<Map<String, Object>> distribution = calculateDistribution(assets);
        
        // Build response
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("totalValue", portfolioSummary.getTotalValue().getAmount());
        response.put("totalAssets", assets.size());
        response.put("bestPerformer", bestPerformer);
        response.put("assets", assetsList);
        response.put("transactions", transactions);
        response.put("distribution", distribution);
        
        return ResponseEntity.ok(response);
    }

    /**
     * Get all assets in legacy format including inactive ones.
     * Useful for Capital Gains report which needs closed FDs.
     */
    @GetMapping("/assets-legacy")
    @Operation(summary = "Get all assets in legacy format (including inactive)")
    public ResponseEntity<List<Map<String, Object>>> getAllAssetsLegacy(
            @RequestParam(required = false, defaultValue = "false") boolean includeInactive) {
        
        List<Asset> assets;
        if (includeInactive) {
            assets = assetService.getAllAssetsWithDetails();
        } else {
            assets = assetService.getAllActiveAssetsWithDetails();
        }
        
        List<Map<String, Object>> assetsList = assets.stream()
            .map(this::transformAssetToLegacyFormat)
            .collect(Collectors.toList());
        
        return ResponseEntity.ok(assetsList);
    }

    /**
     * Get chart data in the legacy format (date -> value object).
     */
    @GetMapping("/chart-data")
    @Operation(summary = "Get chart data (legacy format)")
    public ResponseEntity<Map<String, Object>> getLegacyChartData(
            @RequestParam(required = false) String assetId) {
        
        Map<String, Object> dataPoints = new LinkedHashMap<>();
        
        if (assetId != null && !assetId.isEmpty()) {
            // Chart data for specific asset
            UUID uuid = UUID.fromString(assetId);
            List<ValueSnapshot> snapshots = snapshotRepository.findByAsset_IdOrderByRecordedDateAsc(uuid);
            
            for (ValueSnapshot snapshot : snapshots) {
                String dateStr = snapshot.getRecordedDate().toString();
                dataPoints.put(dateStr, snapshot.getValueInr());
            }
        } else {
            // Portfolio-wide chart data
            List<LocalDate> dates = snapshotRepository.findAllDistinctDates();
            Collections.sort(dates);
            
            for (LocalDate date : dates) {
                BigDecimal totalValue = snapshotRepository.calculateTotalPortfolioValue(date);
                dataPoints.put(date.toString(), totalValue);
            }
        }
        
        return ResponseEntity.ok(dataPoints);
    }

    /**
     * Transform an Asset entity to the legacy frontend format.
     */
    private Map<String, Object> transformAssetToLegacyFormat(Asset asset) {
        Map<String, Object> result = new LinkedHashMap<>();
        
        // Basic fields
        result.put("id", asset.getId().toString());
        result.put("_id", asset.getId().toString()); // MongoDB compatibility
        result.put("name", asset.getName());
        result.put("type", mapAssetTypeToLegacy(asset.getAssetType()));
        result.put("status", asset.getStatus().name().equals("ACTIVE") ? "Active" : asset.getStatus().name());
        
        // Get current value from latest snapshot
        BigDecimal currentValue = assetService.getLatestSnapshot(asset.getId())
            .map(ValueSnapshot::getValueInr)
            .orElse(BigDecimal.ZERO);
        result.put("currentValue", currentValue);
        
        // Build metadata based on asset type
        Map<String, Object> metadata = buildMetadata(asset);
        result.put("metadata", metadata);
        
        // Timestamps
        result.put("createdAt", asset.getCreatedAt() != null ? asset.getCreatedAt().toString() : null);
        
        return result;
    }

    /**
     * Map internal asset type to legacy frontend format.
     */
    private String mapAssetTypeToLegacy(AssetType type) {
        return switch (type) {
            case STOCK -> "Stock";
            case MUTUAL_FUND -> "Mutual Fund";
            case FIXED_DEPOSIT -> "Fixed Deposit";
            case BANK_ACCOUNT -> "Bank";
        };
    }

    /**
     * Build metadata object based on asset type.
     */
    private Map<String, Object> buildMetadata(Asset asset) {
        Map<String, Object> metadata = new LinkedHashMap<>();
        
        switch (asset.getAssetType()) {
            case STOCK -> {
                var details = asset.getStockDetails();
                if (details != null) {
                    metadata.put("ticker", details.getTicker());
                    metadata.put("exchange", details.getExchange());
                    
                    // Get latest snapshot data for stock-specific fields
                    assetService.getLatestSnapshot(asset.getId()).ifPresent(snapshot -> {
                        metadata.put("quantity", snapshot.getQuantity());
                        metadata.put("stockValueUSD", snapshot.getUnitPriceUsd());
                        metadata.put("usdToINRRate", snapshot.getExchangeRate());
                    });
                }
            }
            case MUTUAL_FUND -> {
                var details = asset.getMutualFundDetails();
                if (details != null) {
                    metadata.put("fundHouse", details.getFundHouse());
                    metadata.put("schemeCode", details.getSchemeCode());
                    metadata.put("schemeType", details.getSchemeType());
                    
                    // Get latest snapshot data for MF-specific fields
                    assetService.getLatestSnapshot(asset.getId()).ifPresent(snapshot -> {
                        metadata.put("units", snapshot.getUnits());
                        metadata.put("nav", snapshot.getNavInr());
                    });
                }
            }
            case FIXED_DEPOSIT -> {
                var details = asset.getFixedDepositDetails();
                if (details != null) {
                    metadata.put("bankName", details.getBankName());
                    metadata.put("principal", details.getPrincipal());
                    metadata.put("interestRate", details.getInterestRate());
                    metadata.put("compoundingFreq", details.getCompoundingFreq());
                    metadata.put("startDate", details.getStartDate() != null ? details.getStartDate().toString() : null);
                    metadata.put("maturityDate", details.getMaturityDate() != null ? details.getMaturityDate().toString() : null);
                    metadata.put("status", details.getClosedDate() != null ? "Closed" : "Active");
                    
                    if (details.getActualReceived() != null) {
                        metadata.put("actualReceived", details.getActualReceived());
                    }
                    if (details.getTdsDeducted() != null) {
                        metadata.put("tdsDeducted", details.getTdsDeducted());
                    }
                }
            }
            case BANK_ACCOUNT -> {
                var details = asset.getBankAccountDetails();
                if (details != null) {
                    metadata.put("bankName", details.getBankName());
                    metadata.put("accountType", details.getAccountType());
                    metadata.put("accountNumberHint", details.getAccountNumberHint());
                    metadata.put("ifscCode", details.getIfscCode());
                }
            }
        }
        
        return metadata;
    }

    /**
     * Find the best performing asset (highest current value).
     */
    private Map<String, Object> findBestPerformer(List<Asset> assets) {
        Map<String, Object> bestPerformer = new LinkedHashMap<>();
        bestPerformer.put("name", "N/A");
        
        Asset best = null;
        BigDecimal bestValue = BigDecimal.ZERO;
        
        for (Asset asset : assets) {
            BigDecimal value = assetService.getLatestSnapshot(asset.getId())
                .map(ValueSnapshot::getValueInr)
                .orElse(BigDecimal.ZERO);
            
            if (value.compareTo(bestValue) > 0) {
                bestValue = value;
                best = asset;
            }
        }
        
        if (best != null) {
            bestPerformer.put("name", best.getName());
            bestPerformer.put("value", bestValue);
            bestPerformer.put("type", mapAssetTypeToLegacy(best.getAssetType()));
        }
        
        return bestPerformer;
    }

    /**
     * Get recent snapshots transformed to transaction-like format.
     */
    private List<Map<String, Object>> getRecentSnapshotsAsTransactions(int limit) {
        // Get all snapshots ordered by date descending
        List<ValueSnapshot> allSnapshots = snapshotRepository.findAll()
            .stream()
            .sorted((a, b) -> {
                int dateCompare = b.getRecordedDate().compareTo(a.getRecordedDate());
                if (dateCompare != 0) return dateCompare;
                return b.getCreatedAt().compareTo(a.getCreatedAt());
            })
            .limit(limit)
            .collect(Collectors.toList());
        
        return allSnapshots.stream()
            .map(this::snapshotToTransaction)
            .collect(Collectors.toList());
    }

    /**
     * Transform a snapshot to transaction-like format for frontend compatibility.
     */
    private Map<String, Object> snapshotToTransaction(ValueSnapshot snapshot) {
        Map<String, Object> tx = new LinkedHashMap<>();
        
        tx.put("id", snapshot.getId().toString());
        tx.put("_id", snapshot.getId().toString());
        tx.put("assetId", snapshot.getAssetId().toString());
        tx.put("type", "Update");
        tx.put("amount", snapshot.getValueInr());
        tx.put("date", snapshot.getRecordedDate().toString());
        tx.put("description", snapshot.getNotes() != null ? snapshot.getNotes() : "Value recorded");
        
        // Get asset name
        assetService.getAssetById(snapshot.getAssetId())
            .ifPresent(asset -> tx.put("assetName", asset.getName()));
        
        return tx;
    }

    /**
     * Calculate value distribution by asset type.
     */
    private List<Map<String, Object>> calculateDistribution(List<Asset> assets) {
        Map<String, BigDecimal> valueByType = new LinkedHashMap<>();
        
        for (Asset asset : assets) {
            String type = mapAssetTypeToLegacy(asset.getAssetType());
            BigDecimal value = assetService.getLatestSnapshot(asset.getId())
                .map(ValueSnapshot::getValueInr)
                .orElse(BigDecimal.ZERO);
            
            valueByType.merge(type, value, BigDecimal::add);
        }
        
        return valueByType.entrySet().stream()
            .map(entry -> {
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("type", entry.getKey());
                item.put("value", entry.getValue());
                return item;
            })
            .collect(Collectors.toList());
    }
}

