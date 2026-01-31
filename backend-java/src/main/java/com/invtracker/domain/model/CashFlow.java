package com.invtracker.domain.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Cash flow record for XIRR calculation.
 * 
 * Tracks money flowing in and out of the portfolio.
 * Can be:
 * - Manually entered (is_inferred = false)
 * - Inferred from snapshot changes (is_inferred = true)
 * 
 * Sign convention:
 * - Negative amount = Money invested (cash out of pocket, into portfolio)
 * - Positive amount = Money received (cash into pocket, out of portfolio)
 * 
 * This matches Excel XIRR convention where:
 * - Initial investment is negative
 * - Final value / withdrawals are positive
 */
@Entity
@Table(name = "cash_flows")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CashFlow {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    /**
     * Date of the cash flow
     */
    @NotNull(message = "Flow date is required")
    @Column(name = "flow_date", nullable = false)
    private LocalDate flowDate;

    /**
     * Amount in INR.
     * Negative = invested, Positive = received
     */
    @NotNull(message = "Amount is required")
    @Column(name = "amount_inr", nullable = false, precision = 19, scale = 4)
    private BigDecimal amountInr;

    /**
     * Type of cash flow for categorization and reporting.
     * Examples: FD_PURCHASE, FD_MATURITY, STOCK_BUY, STOCK_SELL, BANK_DEPOSIT, BANK_WITHDRAWAL
     */
    @NotBlank(message = "Flow type is required")
    @Size(max = 50)
    @Column(name = "flow_type", nullable = false, length = 50)
    private String flowType;

    /**
     * Associated asset (optional - some flows might be portfolio-level)
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "asset_id")
    private Asset asset;

    /**
     * Source snapshot if this cash flow was inferred
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "snapshot_id")
    private ValueSnapshot snapshot;

    /**
     * Description of the cash flow
     */
    @Size(max = 500)
    @Column(length = 500)
    private String description;

    /**
     * Whether this cash flow was inferred from snapshot changes
     * vs manually entered by user
     */
    @Column(name = "is_inferred", nullable = false)
    @Builder.Default
    private boolean isInferred = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    // ========== Lifecycle callbacks ==========

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
    }

    // ========== Common flow types ==========

    public static final String TYPE_FD_PURCHASE = "FD_PURCHASE";
    public static final String TYPE_FD_MATURITY = "FD_MATURITY";
    public static final String TYPE_STOCK_BUY = "STOCK_BUY";
    public static final String TYPE_STOCK_SELL = "STOCK_SELL";
    public static final String TYPE_MF_BUY = "MF_BUY";
    public static final String TYPE_MF_REDEEM = "MF_REDEEM";
    public static final String TYPE_BANK_DEPOSIT = "BANK_DEPOSIT";
    public static final String TYPE_BANK_WITHDRAWAL = "BANK_WITHDRAWAL";
    public static final String TYPE_PORTFOLIO_VALUE = "PORTFOLIO_VALUE";  // Current value for XIRR

    // ========== Helper methods ==========

    /**
     * Check if this is an investment (money going into portfolio)
     */
    public boolean isInvestment() {
        return amountInr != null && amountInr.compareTo(BigDecimal.ZERO) < 0;
    }

    /**
     * Check if this is a receipt (money coming out of portfolio)
     */
    public boolean isReceipt() {
        return amountInr != null && amountInr.compareTo(BigDecimal.ZERO) > 0;
    }

    /**
     * Get absolute amount (always positive)
     */
    public BigDecimal getAbsoluteAmount() {
        return amountInr != null ? amountInr.abs() : BigDecimal.ZERO;
    }

    // ========== Factory methods ==========

    /**
     * Create an investment cash flow (money into portfolio)
     */
    public static CashFlow investment(LocalDate date, BigDecimal amount, String flowType, Asset asset) {
        return CashFlow.builder()
            .flowDate(date)
            .amountInr(amount.negate().abs().negate()) // Ensure negative
            .flowType(flowType)
            .asset(asset)
            .isInferred(false)
            .build();
    }

    /**
     * Create a receipt cash flow (money out of portfolio)
     */
    public static CashFlow receipt(LocalDate date, BigDecimal amount, String flowType, Asset asset) {
        return CashFlow.builder()
            .flowDate(date)
            .amountInr(amount.abs()) // Ensure positive
            .flowType(flowType)
            .asset(asset)
            .isInferred(false)
            .build();
    }
}

