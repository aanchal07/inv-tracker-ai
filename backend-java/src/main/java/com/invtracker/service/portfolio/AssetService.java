package com.invtracker.service.portfolio;

import com.invtracker.domain.model.*;
import com.invtracker.domain.repository.AssetRepository;
import com.invtracker.domain.repository.CashFlowRepository;
import com.invtracker.domain.repository.ValueSnapshotRepository;
import com.invtracker.service.calculation.FixedDepositCalculator;
import com.invtracker.service.calculation.MutualFundCalculator;
import com.invtracker.service.calculation.StockValueCalculator;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Service for managing assets and their value snapshots.
 * 
 * Provides business logic for:
 * - Creating, updating, and deleting assets
 * - Recording value snapshots
 * - Retrieving asset information with calculated values
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AssetService {

    private final AssetRepository assetRepository;
    private final ValueSnapshotRepository snapshotRepository;
    private final CashFlowRepository cashFlowRepository;
    private final FixedDepositCalculator fdCalculator;
    private final StockValueCalculator stockCalculator;
    private final MutualFundCalculator mfCalculator;

    // ========== Asset CRUD Operations ==========

    /**
     * Get all active assets.
     */
    @Transactional(readOnly = true)
    public List<Asset> getAllActiveAssets() {
        return assetRepository.findAllActive();
    }

    /**
     * Get all active assets with details eagerly loaded.
     */
    @Transactional(readOnly = true)
    public List<Asset> getAllActiveAssetsWithDetails() {
        return assetRepository.findAllActiveWithDetails();
    }

    /**
     * Get all assets (including inactive) with details eagerly loaded.
     */
    @Transactional(readOnly = true)
    public List<Asset> getAllAssetsWithDetails() {
        return assetRepository.findAllWithDetails();
    }

    /**
     * Get all inactive (CLOSED or DELETED) assets with details eagerly loaded.
     */
    @Transactional(readOnly = true)
    public List<Asset> getAllInactiveAssetsWithDetails() {
        return assetRepository.findAllInactiveWithDetails();
    }

    /**
     * Get asset by ID.
     */
    @Transactional(readOnly = true)
    public Optional<Asset> getAssetById(UUID id) {
        return assetRepository.findByIdWithDetails(id);
    }

    /**
     * Get active assets of a specific type.
     */
    @Transactional(readOnly = true)
    public List<Asset> getActiveAssetsByType(AssetType type) {
        return assetRepository.findActiveByType(type);
    }

    /**
     * Create a new stock asset.
     */
    @Transactional
    public Asset createStock(String name, String ticker, String exchange, String notes) {
        validateUniqueAsset(name, AssetType.STOCK);

        Asset asset = Asset.builder()
            .name(name)
            .assetType(AssetType.STOCK)
            .notes(notes)
            .build();

        StockDetails details = StockDetails.builder()
            .ticker(ticker)
            .exchange(exchange)
            .build();
        asset.setStockDetails(details);

        return assetRepository.save(asset);
    }

    /**
     * Create a new mutual fund asset.
     */
    @Transactional
    public Asset createMutualFund(String name, String fundHouse, String schemeCode, 
                                   String schemeType, String notes) {
        validateUniqueAsset(name, AssetType.MUTUAL_FUND);

        Asset asset = Asset.builder()
            .name(name)
            .assetType(AssetType.MUTUAL_FUND)
            .notes(notes)
            .build();

        MutualFundDetails details = MutualFundDetails.builder()
            .fundHouse(fundHouse)
            .schemeCode(schemeCode)
            .schemeType(schemeType)
            .build();
        asset.setMutualFundDetails(details);

        return assetRepository.save(asset);
    }

    /**
     * Create a new fixed deposit asset.
     */
    @Transactional
    public Asset createFixedDeposit(String name, String bankName, BigDecimal principal,
                                     BigDecimal interestRate, String compoundingFreq,
                                     LocalDate startDate, LocalDate maturityDate, String notes) {
        validateUniqueAsset(name, AssetType.FIXED_DEPOSIT);

        // Validate dates before creating entity
        if (maturityDate != null && startDate != null && !maturityDate.isAfter(startDate)) {
            throw new IllegalArgumentException("Maturity date must be after start date");
        }

        Asset asset = Asset.builder()
            .name(name)
            .assetType(AssetType.FIXED_DEPOSIT)
            .notes(notes)
            .build();

        FixedDepositDetails details = FixedDepositDetails.builder()
            .bankName(bankName)
            .principal(principal)
            .interestRate(interestRate)
            .compoundingFreq(compoundingFreq != null ? compoundingFreq : "QUARTERLY")
            .startDate(startDate)
            .maturityDate(maturityDate)
            .build();
        asset.setFixedDepositDetails(details);

        return assetRepository.save(asset);
    }

    /**
     * Create a new bank account asset.
     */
    @Transactional
    public Asset createBankAccount(String name, String bankName, String accountType,
                                    String accountNumberHint, String ifscCode, String notes) {
        validateUniqueAsset(name, AssetType.BANK_ACCOUNT);

        Asset asset = Asset.builder()
            .name(name)
            .assetType(AssetType.BANK_ACCOUNT)
            .notes(notes)
            .build();

        BankAccountDetails details = BankAccountDetails.builder()
            .bankName(bankName)
            .accountType(accountType)
            .accountNumberHint(accountNumberHint)
            .ifscCode(ifscCode)
            .build();
        asset.setBankAccountDetails(details);

        return assetRepository.save(asset);
    }

    /**
     * Update asset notes.
     */
    @Transactional
    public Asset updateNotes(UUID assetId, String notes) {
        Asset asset = findAssetOrThrow(assetId);
        asset.setNotes(notes);
        return assetRepository.save(asset);
    }

    /**
     * Close an asset (mark as completed/sold/matured).
     */
    @Transactional
    public Asset closeAsset(UUID assetId) {
        Asset asset = findAssetOrThrow(assetId);
        asset.close();
        log.info("Asset closed: {} ({})", asset.getName(), assetId);
        return assetRepository.save(asset);
    }

    /**
     * Close a fixed deposit with maturity details.
     */
    @Transactional
    public Asset closeFixedDeposit(UUID assetId, BigDecimal actualReceived, 
                                    BigDecimal tdsDeducted, LocalDate closedDate) {
        Asset asset = findAssetOrThrow(assetId);
        
        if (asset.getAssetType() != AssetType.FIXED_DEPOSIT) {
            throw new IllegalArgumentException("Asset is not a fixed deposit");
        }

        FixedDepositDetails fd = asset.getFixedDepositDetails();
        fd.setActualReceived(actualReceived);
        fd.setTdsDeducted(tdsDeducted);
        fd.setClosedDate(closedDate != null ? closedDate : LocalDate.now());
        
        asset.close();
        log.info("Fixed deposit closed: {} with actual received: {}", asset.getName(), actualReceived);
        
        return assetRepository.save(asset);
    }

    /**
     * Soft delete an asset.
     */
    @Transactional
    public void deleteAsset(UUID assetId) {
        Asset asset = findAssetOrThrow(assetId);
        asset.delete();
        assetRepository.save(asset);
        log.info("Asset deleted: {} ({})", asset.getName(), assetId);
    }

    /**
     * Restore a deleted asset back to ACTIVE status.
     */
    @Transactional
    public Asset restoreAsset(UUID assetId) {
        Asset asset = findAssetOrThrow(assetId);
        if (asset.getStatus() != AssetStatus.DELETED) {
            throw new IllegalArgumentException("Asset is not deleted and cannot be restored");
        }
        asset.setStatus(AssetStatus.ACTIVE);
        log.info("Asset restored: {} ({})", asset.getName(), assetId);
        return assetRepository.save(asset);
    }

    /**
     * Permanently delete an asset and all its associated data.
     * This includes value snapshots and cash flows.
     * 
     * WARNING: This is a destructive operation that cannot be undone.
     * Historical portfolio values will change retroactively.
     * 
     * @param assetId The ID of the asset to delete
     * @return The number of snapshots that were deleted
     */
    @Transactional
    public int deleteAssetPermanently(UUID assetId) {
        Asset asset = findAssetOrThrow(assetId);
        
        // Delete cash flows first (may reference snapshots)
        cashFlowRepository.deleteByAsset_Id(assetId);
        
        // Delete snapshots
        long snapshotCount = snapshotRepository.countByAsset_Id(assetId);
        snapshotRepository.deleteByAsset_Id(assetId);
        
        // Delete asset (cascades to detail tables via JPA)
        assetRepository.delete(asset);
        
        log.info("Permanently deleted asset {} ({}) with {} snapshots", asset.getName(), assetId, snapshotCount);
        return (int) snapshotCount;
    }

    // ========== Snapshot Operations ==========

    /**
     * Record a stock snapshot.
     */
    @Transactional
    public ValueSnapshot recordStockSnapshot(UUID assetId, LocalDate date,
                                              BigDecimal quantity, BigDecimal priceUsd,
                                              BigDecimal exchangeRate, String notes) {
        Asset asset = findAssetOrThrow(assetId);
        validateAssetType(asset, AssetType.STOCK);
        validateSnapshotDate(assetId, date);

        BigDecimal valueInr = stockCalculator.calculateValueInr(quantity, priceUsd, exchangeRate).getAmount();

        ValueSnapshot snapshot = ValueSnapshot.builder()
            .asset(asset)
            .recordedDate(date)
            .quantity(quantity)
            .unitPriceUsd(priceUsd)
            .exchangeRate(exchangeRate)
            .valueInr(valueInr)
            .notes(notes)
            .build();

        return snapshotRepository.save(snapshot);
    }

    /**
     * Record a mutual fund snapshot.
     */
    @Transactional
    public ValueSnapshot recordMutualFundSnapshot(UUID assetId, LocalDate date,
                                                   BigDecimal units, BigDecimal navInr,
                                                   String notes) {
        Asset asset = findAssetOrThrow(assetId);
        validateAssetType(asset, AssetType.MUTUAL_FUND);
        validateSnapshotDate(assetId, date);

        BigDecimal valueInr = mfCalculator.calculateValue(units, navInr).getAmount();

        ValueSnapshot snapshot = ValueSnapshot.builder()
            .asset(asset)
            .recordedDate(date)
            .units(units)
            .navInr(navInr)
            .valueInr(valueInr)
            .notes(notes)
            .build();

        return snapshotRepository.save(snapshot);
    }

    /**
     * Record a bank account snapshot.
     */
    @Transactional
    public ValueSnapshot recordBankAccountSnapshot(UUID assetId, LocalDate date,
                                                    BigDecimal balance, 
                                                    BigDecimal externalCashFlow,
                                                    String notes) {
        Asset asset = findAssetOrThrow(assetId);
        validateAssetType(asset, AssetType.BANK_ACCOUNT);
        validateSnapshotDate(assetId, date);

        ValueSnapshot snapshot = ValueSnapshot.builder()
            .asset(asset)
            .recordedDate(date)
            .balance(balance)
            .valueInr(balance)
            .externalCashFlow(externalCashFlow)
            .notes(notes)
            .build();

        return snapshotRepository.save(snapshot);
    }

    /**
     * Record a fixed deposit snapshot (current accrued value).
     */
    @Transactional
    public ValueSnapshot recordFixedDepositSnapshot(UUID assetId, LocalDate date, String notes) {
        Asset asset = findAssetOrThrow(assetId);
        validateAssetType(asset, AssetType.FIXED_DEPOSIT);
        validateSnapshotDate(assetId, date);

        // Calculate current value based on FD details
        BigDecimal currentValue = fdCalculator.calculateCurrentValue(asset.getFixedDepositDetails()).getAmount();

        ValueSnapshot snapshot = ValueSnapshot.builder()
            .asset(asset)
            .recordedDate(date)
            .fdCurrentValue(currentValue)
            .valueInr(currentValue)
            .notes(notes)
            .build();

        return snapshotRepository.save(snapshot);
    }

    /**
     * Create an initial snapshot for a newly created asset.
     * This is a common method that handles all asset types based on the provided data.
     * 
     * @param asset The newly created asset
     * @param recordedDate Date for the snapshot (defaults to today if null)
     * @param quantity For STOCK: initial quantity
     * @param unitPriceUsd For STOCK: initial unit price in USD
     * @param exchangeRate For STOCK: USD to INR exchange rate
     * @param units For MUTUAL_FUND: initial units
     * @param navInr For MUTUAL_FUND: initial NAV in INR
     * @param balance For BANK_ACCOUNT: initial balance
     * @param externalCashFlow For BANK_ACCOUNT: optional external cash flow
     * @param notes Optional notes for the snapshot
     * @return The created snapshot, or null if no snapshot data was provided
     */
    @Transactional
    public ValueSnapshot createInitialSnapshot(Asset asset, LocalDate recordedDate,
                                               BigDecimal quantity, BigDecimal unitPriceUsd, BigDecimal exchangeRate,
                                               BigDecimal units, BigDecimal navInr,
                                               BigDecimal balance, BigDecimal externalCashFlow,
                                               String notes) {
        // Default to today if no date provided
        LocalDate snapshotDate = recordedDate != null ? recordedDate : LocalDate.now();
        
        // Validate that snapshot doesn't already exist for this date
        validateSnapshotDate(asset.getId(), snapshotDate);

        ValueSnapshot snapshot = switch (asset.getAssetType()) {
            case STOCK -> {
                if (quantity == null || unitPriceUsd == null || exchangeRate == null) {
                    log.debug("Skipping initial snapshot for stock {} - missing snapshot data", asset.getName());
                    yield null;
                }
                BigDecimal valueInr = stockCalculator.calculateValueInr(quantity, unitPriceUsd, exchangeRate).getAmount();
                yield ValueSnapshot.builder()
                    .asset(asset)
                    .recordedDate(snapshotDate)
                    .quantity(quantity)
                    .unitPriceUsd(unitPriceUsd)
                    .exchangeRate(exchangeRate)
                    .valueInr(valueInr)
                    .notes(notes != null ? notes : "Initial snapshot")
                    .build();
            }
            case MUTUAL_FUND -> {
                if (units == null || navInr == null) {
                    log.debug("Skipping initial snapshot for mutual fund {} - missing snapshot data", asset.getName());
                    yield null;
                }
                BigDecimal valueInr = mfCalculator.calculateValue(units, navInr).getAmount();
                yield ValueSnapshot.builder()
                    .asset(asset)
                    .recordedDate(snapshotDate)
                    .units(units)
                    .navInr(navInr)
                    .valueInr(valueInr)
                    .notes(notes != null ? notes : "Initial snapshot")
                    .build();
            }
            case BANK_ACCOUNT -> {
                if (balance == null) {
                    log.debug("Skipping initial snapshot for bank account {} - missing balance", asset.getName());
                    yield null;
                }
                yield ValueSnapshot.builder()
                    .asset(asset)
                    .recordedDate(snapshotDate)
                    .balance(balance)
                    .valueInr(balance)
                    .externalCashFlow(externalCashFlow)
                    .notes(notes != null ? notes : "Initial balance")
                    .build();
            }
            case FIXED_DEPOSIT -> {
                // For FD, we always create a snapshot as the value can be calculated from FD details
                try {
                    BigDecimal currentValue = fdCalculator.calculateCurrentValue(asset.getFixedDepositDetails()).getAmount();
                    yield ValueSnapshot.builder()
                        .asset(asset)
                        .recordedDate(snapshotDate)
                        .fdCurrentValue(currentValue)
                        .valueInr(currentValue)
                        .notes(notes != null ? notes : "Initial snapshot")
                        .build();
                } catch (IllegalArgumentException e) {
                    log.warn("Failed to calculate FD current value for asset {}: {}. Using principal as fallback.", 
                        asset.getName(), e.getMessage());
                    // Fallback to principal if calculation fails (e.g., invalid dates)
                    BigDecimal principal = asset.getFixedDepositDetails().getPrincipal();
                    yield ValueSnapshot.builder()
                        .asset(asset)
                        .recordedDate(snapshotDate)
                        .fdCurrentValue(principal)
                        .valueInr(principal)
                        .notes(notes != null ? notes : "Initial snapshot (calculation failed: " + e.getMessage() + ")")
                        .build();
                }
            }
        };

        if (snapshot != null) {
            snapshot = snapshotRepository.save(snapshot);
            log.info("Created initial snapshot for asset {} ({}) on {}", asset.getName(), asset.getId(), snapshotDate);
        }
        
        return snapshot;
    }

    /**
     * Get latest snapshot for an asset.
     */
    @Transactional(readOnly = true)
    public Optional<ValueSnapshot> getLatestSnapshot(UUID assetId) {
        return snapshotRepository.findLatestByAssetId(assetId);
    }

    /**
     * Get snapshot history for an asset.
     */
    @Transactional(readOnly = true)
    public List<ValueSnapshot> getSnapshotHistory(UUID assetId) {
        return snapshotRepository.findByAsset_IdOrderByRecordedDateDesc(assetId);
    }

    /**
     * Get snapshot history within a date range.
     */
    @Transactional(readOnly = true)
    public List<ValueSnapshot> getSnapshotHistory(UUID assetId, LocalDate startDate, LocalDate endDate) {
        return snapshotRepository.findByAssetIdAndDateRange(assetId, startDate, endDate);
    }

    // ========== Helper Methods ==========

    private Asset findAssetOrThrow(UUID assetId) {
        return assetRepository.findById(assetId)
            .orElseThrow(() -> new IllegalArgumentException("Asset not found: " + assetId));
    }

    private void validateUniqueAsset(String name, AssetType type) {
        if (assetRepository.existsByNameAndAssetType(name, type)) {
            throw new IllegalArgumentException("Asset with name '" + name + "' already exists for type " + type);
        }
    }

    private void validateAssetType(Asset asset, AssetType expectedType) {
        if (asset.getAssetType() != expectedType) {
            throw new IllegalArgumentException(
                "Asset type mismatch: expected " + expectedType + ", got " + asset.getAssetType()
            );
        }
    }

    private void validateSnapshotDate(UUID assetId, LocalDate date) {
        if (snapshotRepository.existsByAsset_IdAndRecordedDate(assetId, date)) {
            throw new IllegalArgumentException("Snapshot already exists for this asset on " + date);
        }
    }
}

