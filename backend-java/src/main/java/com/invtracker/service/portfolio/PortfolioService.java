package com.invtracker.service.portfolio;

import com.invtracker.domain.model.*;
import com.invtracker.domain.repository.AssetRepository;
import com.invtracker.domain.repository.CashFlowRepository;
import com.invtracker.domain.repository.ValueSnapshotRepository;
import com.invtracker.domain.valueobject.Money;
import com.invtracker.service.calculation.*;
import lombok.Builder;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Service for portfolio-level operations.
 * 
 * Provides:
 * - Portfolio summary (total value, breakdown by type)
 * - Portfolio history (net worth over time)
 * - XIRR calculation for overall portfolio
 * - Asset distribution analysis
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class PortfolioService {

    private final AssetRepository assetRepository;
    private final ValueSnapshotRepository snapshotRepository;
    private final CashFlowRepository cashFlowRepository;
    private final XirrCalculator xirrCalculator;
    private final CashFlowInferenceService cashFlowInferenceService;
    private final FixedDepositCalculator fdCalculator;

    /**
     * Get portfolio summary with breakdown by asset type.
     */
    @Transactional(readOnly = true)
    public PortfolioSummary getPortfolioSummary() {
        List<Asset> activeAssets = assetRepository.findAllActiveWithDetails();
        
        if (activeAssets.isEmpty()) {
            return PortfolioSummary.empty();
        }

        Map<AssetType, BigDecimal> valueByType = new EnumMap<>(AssetType.class);
        Map<AssetType, Integer> countByType = new EnumMap<>(AssetType.class);
        Map<UUID, BigDecimal> valueByAsset = new HashMap<>();
        LocalDate lastUpdated = null;

        for (Asset asset : activeAssets) {
            Optional<ValueSnapshot> latestSnapshot = snapshotRepository.findLatestByAssetId(asset.getId());
            
            BigDecimal assetValue;
            LocalDate snapshotDate;
            
            if (latestSnapshot.isPresent()) {
                assetValue = latestSnapshot.get().getValueInr();
                snapshotDate = latestSnapshot.get().getRecordedDate();
            } else if (asset.getAssetType() == AssetType.FIXED_DEPOSIT) {
                // For FD without snapshot, calculate current value
                try {
                    assetValue = fdCalculator.calculateCurrentValue(asset.getFixedDepositDetails()).getAmount();
                    snapshotDate = LocalDate.now();
                } catch (IllegalArgumentException e) {
                    // FD has invalid dates - use principal as fallback
                    log.warn("FD {} has invalid dates, using principal as value: {}", asset.getName(), e.getMessage());
                    assetValue = asset.getFixedDepositDetails().getPrincipal();
                    snapshotDate = LocalDate.now();
                }
            } else {
                continue; // Skip assets without snapshots
            }

            // Update totals
            valueByType.merge(asset.getAssetType(), assetValue, BigDecimal::add);
            countByType.merge(asset.getAssetType(), 1, Integer::sum);
            valueByAsset.put(asset.getId(), assetValue);
            
            if (lastUpdated == null || snapshotDate.isAfter(lastUpdated)) {
                lastUpdated = snapshotDate;
            }
        }

        BigDecimal totalValue = valueByType.values().stream()
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        // Calculate allocation percentages
        Map<AssetType, BigDecimal> allocationByType = new EnumMap<>(AssetType.class);
        for (Map.Entry<AssetType, BigDecimal> entry : valueByType.entrySet()) {
            BigDecimal percentage = totalValue.compareTo(BigDecimal.ZERO) > 0
                ? entry.getValue().divide(totalValue, 4, RoundingMode.HALF_UP).multiply(BigDecimal.valueOf(100))
                : BigDecimal.ZERO;
            allocationByType.put(entry.getKey(), percentage.setScale(2, RoundingMode.HALF_UP));
        }

        return PortfolioSummary.builder()
            .totalValue(Money.inr(totalValue))
            .valueByType(valueByType)
            .countByType(countByType)
            .allocationByType(allocationByType)
            .totalAssets(activeAssets.size())
            .lastUpdated(lastUpdated)
            .build();
    }

    /**
     * Get portfolio value history for charting.
     */
    @Transactional(readOnly = true)
    public List<PortfolioHistoryPoint> getPortfolioHistory(LocalDate startDate, LocalDate endDate) {
        List<LocalDate> dates = snapshotRepository.findAllDistinctDates().stream()
            .filter(d -> !d.isBefore(startDate) && !d.isAfter(endDate))
            .sorted()
            .toList();

        List<PortfolioHistoryPoint> history = new ArrayList<>();
        
        for (LocalDate date : dates) {
            BigDecimal totalValue = snapshotRepository.calculateTotalPortfolioValue(date);
            history.add(PortfolioHistoryPoint.builder()
                .date(date)
                .totalValue(Money.inr(totalValue))
                .build());
        }

        return history;
    }

    /**
     * Get asset distribution for a specific date.
     */
    @Transactional(readOnly = true)
    public List<AssetDistributionItem> getAssetDistribution() {
        List<Asset> activeAssets = assetRepository.findAllActiveWithDetails();
        List<AssetDistributionItem> distribution = new ArrayList<>();

        BigDecimal totalValue = BigDecimal.ZERO;
        Map<Asset, BigDecimal> assetValues = new LinkedHashMap<>();

        for (Asset asset : activeAssets) {
            Optional<ValueSnapshot> snapshot = snapshotRepository.findLatestByAssetId(asset.getId());
            BigDecimal value;
            
            if (snapshot.isPresent()) {
                value = snapshot.get().getValueInr();
            } else if (asset.getAssetType() == AssetType.FIXED_DEPOSIT) {
                try {
                    value = fdCalculator.calculateCurrentValue(asset.getFixedDepositDetails()).getAmount();
                } catch (IllegalArgumentException e) {
                    // FD has invalid dates - use principal as fallback
                    log.warn("FD {} has invalid dates in distribution, using principal: {}", asset.getName(), e.getMessage());
                    value = asset.getFixedDepositDetails().getPrincipal();
                }
            } else {
                continue;
            }
            
            assetValues.put(asset, value);
            totalValue = totalValue.add(value);
        }

        final BigDecimal total = totalValue;
        for (Map.Entry<Asset, BigDecimal> entry : assetValues.entrySet()) {
            BigDecimal percentage = total.compareTo(BigDecimal.ZERO) > 0
                ? entry.getValue().divide(total, 4, RoundingMode.HALF_UP).multiply(BigDecimal.valueOf(100))
                : BigDecimal.ZERO;
            
            distribution.add(AssetDistributionItem.builder()
                .assetId(entry.getKey().getId())
                .assetName(entry.getKey().getName())
                .assetType(entry.getKey().getAssetType())
                .value(Money.inr(entry.getValue()))
                .percentage(percentage.setScale(2, RoundingMode.HALF_UP))
                .build());
        }

        // Sort by value descending
        distribution.sort((a, b) -> b.getValue().getAmount().compareTo(a.getValue().getAmount()));

        return distribution;
    }

    /**
     * Calculate portfolio XIRR.
     */
    @Transactional(readOnly = true)
    public XirrCalculator.XirrResult calculatePortfolioXirr() {
        List<CashFlow> allCashFlows = cashFlowRepository.findAllOrderByDateAsc();
        
        if (allCashFlows.isEmpty()) {
            // No recorded cash flows - try to infer from assets
            allCashFlows = inferAllCashFlows();
        }

        if (allCashFlows.size() < 2) {
            throw new IllegalStateException("Insufficient cash flows for XIRR calculation");
        }

        return xirrCalculator.calculate(allCashFlows);
    }

    /**
     * Calculate XIRR for a specific asset.
     */
    @Transactional(readOnly = true)
    public XirrCalculator.XirrResult calculateAssetXirr(UUID assetId) {
        Asset asset = assetRepository.findByIdWithDetails(assetId)
            .orElseThrow(() -> new IllegalArgumentException("Asset not found: " + assetId));

        List<CashFlow> cashFlows = cashFlowRepository.findByAsset_IdOrderByFlowDateAsc(assetId);
        
        if (cashFlows.isEmpty()) {
            // Infer from snapshots/details
            cashFlows = inferCashFlowsForAsset(asset);
        }

        if (cashFlows.size() < 2) {
            throw new IllegalStateException("Insufficient cash flows for XIRR calculation");
        }

        return xirrCalculator.calculate(cashFlows);
    }

    /**
     * Refresh inferred cash flows for all assets.
     * Deletes existing inferred flows and re-generates them.
     */
    @Transactional
    public void refreshInferredCashFlows() {
        List<Asset> activeAssets = assetRepository.findAllActiveWithDetails();
        
        for (Asset asset : activeAssets) {
            // Delete existing inferred flows
            cashFlowRepository.deleteByAsset_IdAndIsInferredTrue(asset.getId());
            
            // Re-infer
            List<CashFlow> newFlows = inferCashFlowsForAsset(asset);
            cashFlowRepository.saveAll(newFlows);
        }
        
        log.info("Refreshed inferred cash flows for {} assets", activeAssets.size());
    }

    // ========== Helper Methods ==========

    private List<CashFlow> inferAllCashFlows() {
        List<Asset> activeAssets = assetRepository.findAllActiveWithDetails();
        List<CashFlow> allFlows = new ArrayList<>();
        
        for (Asset asset : activeAssets) {
            allFlows.addAll(inferCashFlowsForAsset(asset));
        }
        
        return allFlows;
    }

    private List<CashFlow> inferCashFlowsForAsset(Asset asset) {
        return switch (asset.getAssetType()) {
            case FIXED_DEPOSIT -> 
                cashFlowInferenceService.inferFromFixedDeposit(asset, asset.getFixedDepositDetails());
            case BANK_ACCOUNT -> {
                List<ValueSnapshot> snapshots = snapshotRepository.findByAsset_IdOrderByRecordedDateAsc(asset.getId());
                yield cashFlowInferenceService.inferFromBankSnapshots(asset, snapshots);
            }
            default -> {
                List<ValueSnapshot> snapshots = snapshotRepository.findByAsset_IdOrderByRecordedDateAsc(asset.getId());
                yield cashFlowInferenceService.inferFromSnapshots(asset, snapshots);
            }
        };
    }

    // ========== Result Classes ==========

    @Getter
    @Builder
    public static class PortfolioSummary {
        private final Money totalValue;
        private final Map<AssetType, BigDecimal> valueByType;
        private final Map<AssetType, Integer> countByType;
        private final Map<AssetType, BigDecimal> allocationByType;
        private final int totalAssets;
        private final LocalDate lastUpdated;

        public static PortfolioSummary empty() {
            return PortfolioSummary.builder()
                .totalValue(Money.zeroInr())
                .valueByType(new EnumMap<>(AssetType.class))
                .countByType(new EnumMap<>(AssetType.class))
                .allocationByType(new EnumMap<>(AssetType.class))
                .totalAssets(0)
                .lastUpdated(null)
                .build();
        }
    }

    @Getter
    @Builder
    public static class PortfolioHistoryPoint {
        private final LocalDate date;
        private final Money totalValue;
    }

    @Getter
    @Builder
    public static class AssetDistributionItem {
        private final UUID assetId;
        private final String assetName;
        private final AssetType assetType;
        private final Money value;
        private final BigDecimal percentage;
    }
}

