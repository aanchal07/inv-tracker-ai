package com.invtracker.domain.valueobject;

import lombok.EqualsAndHashCode;
import lombok.Getter;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Objects;

/**
 * Immutable value object representing an interest rate.
 * 
 * Stores rate as percentage (e.g., 7.5 for 7.5%) internally
 * and provides methods to get both percentage and decimal forms.
 * 
 * Usage:
 * ```java
 * InterestRate rate = InterestRate.ofPercent(7.5);
 * BigDecimal decimal = rate.asDecimal();  // 0.075
 * BigDecimal percent = rate.asPercent();  // 7.5
 * ```
 */
@Getter
@EqualsAndHashCode
public final class InterestRate implements Comparable<InterestRate> {

    private static final BigDecimal HUNDRED = new BigDecimal("100");
    private static final int SCALE = 6;
    private static final RoundingMode ROUNDING = RoundingMode.HALF_UP;

    /**
     * The rate stored as percentage (e.g., 7.5 for 7.5%)
     */
    private final BigDecimal percentValue;

    // ========== Constructors ==========

    private InterestRate(BigDecimal percentValue) {
        Objects.requireNonNull(percentValue, "Interest rate cannot be null");
        if (percentValue.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Interest rate cannot be negative: " + percentValue);
        }
        if (percentValue.compareTo(HUNDRED) > 0) {
            throw new IllegalArgumentException("Interest rate cannot exceed 100%: " + percentValue);
        }
        this.percentValue = percentValue.setScale(SCALE, ROUNDING);
    }

    // ========== Factory methods ==========

    /**
     * Create InterestRate from percentage value (e.g., 7.5 for 7.5%)
     */
    public static InterestRate ofPercent(BigDecimal percent) {
        return new InterestRate(percent);
    }

    /**
     * Create InterestRate from percentage value
     */
    public static InterestRate ofPercent(double percent) {
        return new InterestRate(BigDecimal.valueOf(percent));
    }

    /**
     * Create InterestRate from percentage value
     */
    public static InterestRate ofPercent(String percent) {
        return new InterestRate(new BigDecimal(percent));
    }

    /**
     * Create InterestRate from decimal value (e.g., 0.075 for 7.5%)
     */
    public static InterestRate ofDecimal(BigDecimal decimal) {
        return new InterestRate(decimal.multiply(HUNDRED));
    }

    /**
     * Create InterestRate from decimal value
     */
    public static InterestRate ofDecimal(double decimal) {
        return ofDecimal(BigDecimal.valueOf(decimal));
    }

    /**
     * Create zero interest rate
     */
    public static InterestRate zero() {
        return new InterestRate(BigDecimal.ZERO);
    }

    // ========== Conversion methods ==========

    /**
     * Get rate as percentage (e.g., 7.5 for 7.5%)
     */
    public BigDecimal asPercent() {
        return this.percentValue;
    }

    /**
     * Get rate as decimal (e.g., 0.075 for 7.5%)
     */
    public BigDecimal asDecimal() {
        return this.percentValue.divide(HUNDRED, SCALE, ROUNDING);
    }

    /**
     * Get rate per period.
     * 
     * @param periodsPerYear Number of periods per year (e.g., 4 for quarterly, 12 for monthly)
     * @return Rate as decimal per period
     */
    public BigDecimal asDecimalPerPeriod(int periodsPerYear) {
        return asDecimal().divide(BigDecimal.valueOf(periodsPerYear), SCALE, ROUNDING);
    }

    // ========== Arithmetic ==========

    /**
     * Add another interest rate
     */
    public InterestRate add(InterestRate other) {
        return new InterestRate(this.percentValue.add(other.percentValue));
    }

    /**
     * Subtract another interest rate
     */
    public InterestRate subtract(InterestRate other) {
        BigDecimal result = this.percentValue.subtract(other.percentValue);
        if (result.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Resulting interest rate would be negative");
        }
        return new InterestRate(result);
    }

    // ========== Comparison ==========

    @Override
    public int compareTo(InterestRate other) {
        return this.percentValue.compareTo(other.percentValue);
    }

    public boolean isZero() {
        return this.percentValue.compareTo(BigDecimal.ZERO) == 0;
    }

    public boolean isGreaterThan(InterestRate other) {
        return this.percentValue.compareTo(other.percentValue) > 0;
    }

    // ========== Formatting ==========

    @Override
    public String toString() {
        return percentValue.setScale(2, ROUNDING).toPlainString() + "%";
    }

    /**
     * Format with specified decimal places
     */
    public String format(int decimalPlaces) {
        return percentValue.setScale(decimalPlaces, ROUNDING).toPlainString() + "%";
    }
}

