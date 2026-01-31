package com.invtracker.domain.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Fixed Deposit specific details.
 * 
 * Stores all information needed for:
 * - Maturity amount calculation
 * - Quarterly interest accrual (for tax planning)
 * - TDS tracking
 * 
 * Value calculation: Uses compound interest formula
 * A = P(1 + r/n)^(nt)
 * where:
 *   P = principal
 *   r = annual interest rate (as decimal)
 *   n = compounding frequency per year
 *   t = time in years
 */
@Entity
@Table(name = "fixed_deposit_details")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FixedDepositDetails {

    @Id
    @Column(name = "asset_id")
    private UUID assetId;

    @OneToOne(fetch = FetchType.LAZY)
    @MapsId
    @JoinColumn(name = "asset_id")
    private Asset asset;

    /**
     * Bank/Institution where FD is held
     */
    @NotBlank(message = "Bank name is required")
    @Size(max = 255)
    @Column(name = "bank_name", nullable = false, length = 255)
    private String bankName;

    /**
     * Principal amount invested (in INR)
     */
    @NotNull(message = "Principal amount is required")
    @DecimalMin(value = "0.01", message = "Principal must be greater than 0")
    @Column(nullable = false, precision = 19, scale = 4)
    private BigDecimal principal;

    /**
     * Annual interest rate as percentage (e.g., 7.5 for 7.5%)
     */
    @NotNull(message = "Interest rate is required")
    @DecimalMin(value = "0.01", message = "Interest rate must be greater than 0")
    @DecimalMax(value = "50", message = "Interest rate must be at most 50%")
    @Column(name = "interest_rate", nullable = false, precision = 5, scale = 2)
    private BigDecimal interestRate;

    /**
     * Interest compounding frequency
     * Common values: MONTHLY, QUARTERLY, HALF_YEARLY, ANNUAL
     */
    @Size(max = 20)
    @Column(name = "compounding_freq", length = 20)
    @Builder.Default
    private String compoundingFreq = "QUARTERLY";

    /**
     * FD start/booking date
     */
    @NotNull(message = "Start date is required")
    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    /**
     * FD maturity date
     */
    @NotNull(message = "Maturity date is required")
    @Column(name = "maturity_date", nullable = false)
    private LocalDate maturityDate;

    /**
     * Actual amount received on maturity (filled when FD closes)
     * May differ from calculated due to TDS deduction
     */
    @Column(name = "actual_received", precision = 19, scale = 4)
    private BigDecimal actualReceived;

    /**
     * TDS (Tax Deducted at Source) amount
     * Typically 10% of interest if interest > ₹40,000/year
     */
    @Column(name = "tds_deducted", precision = 19, scale = 4)
    private BigDecimal tdsDeducted;

    /**
     * Date when FD was closed/matured
     */
    @Column(name = "closed_date")
    private LocalDate closedDate;

    // ========== Validation ==========

    @AssertTrue(message = "Maturity date must be after start date")
    private boolean isMaturityAfterStart() {
        if (startDate == null || maturityDate == null) {
            return true; // Let @NotNull handle null cases
        }
        return maturityDate.isAfter(startDate);
    }

    // ========== Helper methods ==========

    /**
     * Check if FD has matured (based on current date)
     */
    public boolean isMatured() {
        return LocalDate.now().isAfter(maturityDate) || LocalDate.now().isEqual(maturityDate);
    }

    /**
     * Get tenure in days
     */
    public long getTenureDays() {
        return java.time.temporal.ChronoUnit.DAYS.between(startDate, maturityDate);
    }

    /**
     * Get tenure in years (approximate)
     */
    public double getTenureYears() {
        return getTenureDays() / 365.0;
    }

    /**
     * Get compounding frequency as integer (times per year)
     */
    public int getCompoundingFrequencyPerYear() {
        return switch (compoundingFreq != null ? compoundingFreq.toUpperCase() : "QUARTERLY") {
            case "MONTHLY" -> 12;
            case "QUARTERLY" -> 4;
            case "HALF_YEARLY" -> 2;
            case "ANNUAL" -> 1;
            default -> 4; // Default to quarterly
        };
    }
}

