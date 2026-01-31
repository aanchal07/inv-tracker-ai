package com.invtracker.domain.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Point-in-time value recording for an asset.
 * 
 * This is the core of the snapshot-based tracking system.
 * Each snapshot records the value of an asset at a specific date.
 * 
 * Design principles:
 * - IMMUTABLE: Once created, snapshots cannot be modified (enforced by DB trigger)
 * - APPEND-ONLY: New values are added as new records
 * - SINGLE SOURCE OF TRUTH: value_inr is computed from raw inputs
 * 
 * Raw inputs vary by asset type:
 * - Bank Account: balance
 * - Stock: quantity, unit_price_usd, exchange_rate
 * - Mutual Fund: units, nav_inr
 * - Fixed Deposit: fd_current_value (calculated with interest)
 */
@Entity
@Table(name = "value_snapshots", uniqueConstraints = {
    @UniqueConstraint(name = "uq_snapshot_asset_date", columnNames = {"asset_id", "recorded_date"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ValueSnapshot {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @NotNull(message = "Asset is required")
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "asset_id", nullable = false)
    private Asset asset;

    /**
     * Date this snapshot was recorded for.
     * Cannot be in the future.
     */
    @NotNull(message = "Recorded date is required")
    @PastOrPresent(message = "Recorded date cannot be in the future")
    @Column(name = "recorded_date", nullable = false)
    private LocalDate recordedDate;

    // ========== Raw inputs (only relevant fields populated per asset type) ==========

    /**
     * For BANK_ACCOUNT: The account balance
     */
    @Column(precision = 19, scale = 4)
    private BigDecimal balance;

    /**
     * For STOCK: Number of shares held
     */
    @Column(precision = 19, scale = 6)
    private BigDecimal quantity;

    /**
     * For STOCK: Price per share in USD
     */
    @Column(name = "unit_price_usd", precision = 19, scale = 6)
    private BigDecimal unitPriceUsd;

    /**
     * For STOCK: USD to INR exchange rate
     */
    @Column(name = "exchange_rate", precision = 10, scale = 4)
    private BigDecimal exchangeRate;

    /**
     * For MUTUAL_FUND: Number of units held
     */
    @Column(precision = 19, scale = 6)
    private BigDecimal units;

    /**
     * For MUTUAL_FUND: NAV (Net Asset Value) per unit in INR
     */
    @Column(name = "nav_inr", precision = 19, scale = 4)
    private BigDecimal navInr;

    /**
     * For FIXED_DEPOSIT: Current value including accrued interest
     */
    @Column(name = "fd_current_value", precision = 19, scale = 4)
    private BigDecimal fdCurrentValue;

    // ========== Computed/Validated value ==========

    /**
     * The computed INR value of this snapshot.
     * This is calculated by the application from raw inputs and validated.
     * 
     * Formula by asset type:
     * - Bank Account: balance
     * - Stock: quantity × unit_price_usd × exchange_rate
     * - Mutual Fund: units × nav_inr
     * - Fixed Deposit: fd_current_value
     */
    @NotNull(message = "Value in INR is required")
    @DecimalMin(value = "0", message = "Value cannot be negative")
    @Column(name = "value_inr", nullable = false, precision = 19, scale = 4)
    private BigDecimal valueInr;

    // ========== For XIRR calculation ==========

    /**
     * External cash flow for this snapshot (optional).
     * For bank accounts, this helps distinguish deposits from interest.
     * Positive = money deposited, Negative = money withdrawn
     */
    @Column(name = "external_cash_flow", precision = 19, scale = 4)
    private BigDecimal externalCashFlow;

    // ========== Metadata ==========

    @Size(max = 500)
    @Column(length = 500)
    private String notes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    // ========== Lifecycle callbacks ==========

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
    }

    // ========== Helper methods ==========

    /**
     * Get the asset ID without loading the full asset.
     */
    public UUID getAssetId() {
        return asset != null ? asset.getId() : null;
    }

    /**
     * Check if this snapshot has external cash flow recorded.
     */
    public boolean hasExternalCashFlow() {
        return externalCashFlow != null && externalCashFlow.compareTo(BigDecimal.ZERO) != 0;
    }

    /**
     * Builder helper to set asset and compute value_inr based on asset type.
     * Should be called before building to ensure consistency.
     */
    public static class ValueSnapshotBuilder {
        
        /**
         * Compute and set valueInr based on asset type and raw inputs.
         * Call this after setting all raw inputs.
         */
        public ValueSnapshotBuilder computeValueInr() {
            if (this.balance != null) {
                this.valueInr = this.balance;
            } else if (this.quantity != null && this.unitPriceUsd != null && this.exchangeRate != null) {
                this.valueInr = this.quantity
                    .multiply(this.unitPriceUsd)
                    .multiply(this.exchangeRate)
                    .setScale(4, java.math.RoundingMode.HALF_UP);
            } else if (this.units != null && this.navInr != null) {
                this.valueInr = this.units
                    .multiply(this.navInr)
                    .setScale(4, java.math.RoundingMode.HALF_UP);
            } else if (this.fdCurrentValue != null) {
                this.valueInr = this.fdCurrentValue;
            }
            return this;
        }
    }
}

