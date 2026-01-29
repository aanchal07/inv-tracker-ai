package com.invtracker.service.portfolio;

import com.invtracker.domain.model.*;
import com.invtracker.domain.repository.AssetRepository;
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

