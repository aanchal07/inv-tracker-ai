package com.invtracker.domain.valueobject;

import lombok.EqualsAndHashCode;
import lombok.Getter;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.util.Currency;
import java.util.Locale;
import java.util.Objects;

/**
 * Immutable value object representing a monetary amount.
 * 
 * Uses BigDecimal internally for precise decimal arithmetic,
 * avoiding floating-point errors that would be catastrophic for financial calculations.
 * 
 * Design principles:
 * - Immutable: All operations return new Money instances
 * - Type-safe: Currency is part of the type, preventing currency mixing
 * - Precise: Uses BigDecimal with configurable scale
 * - Null-safe: Never allows null amounts
 * 
 * Usage:
 * ```java
 * Money price = Money.inr(1000);
 * Money total = price.multiply(5);
 * Money withTax = total.add(Money.inr(180));
 * ```
 */
@Getter
@EqualsAndHashCode
public final class Money implements Comparable<Money> {

    /**
     * Default scale for monetary calculations (4 decimal places)
     * This provides enough precision for most currencies and calculations
     */
    public static final int DEFAULT_SCALE = 4;
    
    /**
     * Rounding mode for monetary calculations
     * HALF_UP is the standard rounding mode for financial calculations
     */
    public static final RoundingMode DEFAULT_ROUNDING = RoundingMode.HALF_UP;

    private final BigDecimal amount;
    private final String currency;

    // ========== Constructors (private - use factory methods) ==========

    private Money(BigDecimal amount, String currency) {
        Objects.requireNonNull(amount, "Amount cannot be null");
        Objects.requireNonNull(currency, "Currency cannot be null");
        
        this.amount = amount.setScale(DEFAULT_SCALE, DEFAULT_ROUNDING);
        this.currency = currency.toUpperCase();
    }

    // ========== Factory methods ==========

    /**
     * Create Money with specified currency
     */
    public static Money of(BigDecimal amount, String currency) {
        return new Money(amount, currency);
    }

    /**
     * Create Money from a double value (use with caution - prefer BigDecimal)
     */
    public static Money of(double amount, String currency) {
        return new Money(BigDecimal.valueOf(amount), currency);
    }

    /**
     * Create Money from a string value
     */
    public static Money of(String amount, String currency) {
        return new Money(new BigDecimal(amount), currency);
    }

    /**
     * Create Money in INR (Indian Rupees)
     */
    public static Money inr(BigDecimal amount) {
        return new Money(amount, "INR");
    }

    /**
     * Create Money in INR from double
     */
    public static Money inr(double amount) {
        return inr(BigDecimal.valueOf(amount));
    }

    /**
     * Create Money in INR from string
     */
    public static Money inr(String amount) {
        return inr(new BigDecimal(amount));
    }

    /**
     * Create Money in USD (US Dollars)
     */
    public static Money usd(BigDecimal amount) {
        return new Money(amount, "USD");
    }

    /**
     * Create Money in USD from double
     */
    public static Money usd(double amount) {
        return usd(BigDecimal.valueOf(amount));
    }

    /**
     * Create zero Money in specified currency
     */
    public static Money zero(String currency) {
        return new Money(BigDecimal.ZERO, currency);
    }

    /**
     * Create zero Money in INR
     */
    public static Money zeroInr() {
        return zero("INR");
    }

    // ========== Arithmetic operations ==========

    /**
     * Add another Money amount (must be same currency)
     */
    public Money add(Money other) {
        validateSameCurrency(other);
        return new Money(this.amount.add(other.amount), this.currency);
    }

    /**
     * Subtract another Money amount (must be same currency)
     */
    public Money subtract(Money other) {
        validateSameCurrency(other);
        return new Money(this.amount.subtract(other.amount), this.currency);
    }

    /**
     * Multiply by a factor (e.g., quantity)
     */
    public Money multiply(BigDecimal factor) {
        return new Money(this.amount.multiply(factor), this.currency);
    }

    /**
     * Multiply by a factor
     */
    public Money multiply(double factor) {
        return multiply(BigDecimal.valueOf(factor));
    }

    /**
     * Multiply by an integer factor
     */
    public Money multiply(int factor) {
        return multiply(BigDecimal.valueOf(factor));
    }

    /**
     * Divide by a divisor
     */
    public Money divide(BigDecimal divisor) {
        return new Money(
            this.amount.divide(divisor, DEFAULT_SCALE * 2, DEFAULT_ROUNDING),
            this.currency
        );
    }

    /**
     * Divide by a divisor
     */
    public Money divide(double divisor) {
        return divide(BigDecimal.valueOf(divisor));
    }

    /**
     * Negate the amount
     */
    public Money negate() {
        return new Money(this.amount.negate(), this.currency);
    }

    /**
     * Get absolute value
     */
    public Money abs() {
        return new Money(this.amount.abs(), this.currency);
    }

    // ========== Comparison operations ==========

    /**
     * Check if this amount is greater than another
     */
    public boolean isGreaterThan(Money other) {
        validateSameCurrency(other);
        return this.amount.compareTo(other.amount) > 0;
    }

    /**
     * Check if this amount is less than another
     */
    public boolean isLessThan(Money other) {
        validateSameCurrency(other);
        return this.amount.compareTo(other.amount) < 0;
    }

    /**
     * Check if this amount is zero
     */
    public boolean isZero() {
        return this.amount.compareTo(BigDecimal.ZERO) == 0;
    }

    /**
     * Check if this amount is positive
     */
    public boolean isPositive() {
        return this.amount.compareTo(BigDecimal.ZERO) > 0;
    }

    /**
     * Check if this amount is negative
     */
    public boolean isNegative() {
        return this.amount.compareTo(BigDecimal.ZERO) < 0;
    }

    @Override
    public int compareTo(Money other) {
        validateSameCurrency(other);
        return this.amount.compareTo(other.amount);
    }

    // ========== Conversion ==========

    /**
     * Convert to another currency using exchange rate.
     * 
     * @param targetCurrency The target currency code
     * @param exchangeRate Rate where: 1 unit of current currency = exchangeRate units of target
     * @return Money in target currency
     */
    public Money convertTo(String targetCurrency, BigDecimal exchangeRate) {
        return new Money(this.amount.multiply(exchangeRate), targetCurrency);
    }

    /**
     * Round to specified scale
     */
    public Money round(int scale) {
        return new Money(this.amount.setScale(scale, DEFAULT_ROUNDING), this.currency);
    }

    /**
     * Round to 2 decimal places (typical display format)
     */
    public Money roundForDisplay() {
        return round(2);
    }

    // ========== Formatting ==========

    /**
     * Format as string with currency symbol for Indian locale
     */
    public String formatInr() {
        NumberFormat formatter = NumberFormat.getCurrencyInstance(new Locale("en", "IN"));
        formatter.setCurrency(Currency.getInstance("INR"));
        return formatter.format(this.amount.setScale(2, DEFAULT_ROUNDING));
    }

    /**
     * Format as plain number string
     */
    public String formatPlain() {
        return this.amount.setScale(2, DEFAULT_ROUNDING).toPlainString();
    }

    @Override
    public String toString() {
        return currency + " " + amount.setScale(2, DEFAULT_ROUNDING).toPlainString();
    }

    // ========== Utility ==========

    /**
     * Get amount as BigDecimal (for persistence/calculations)
     */
    public BigDecimal toBigDecimal() {
        return this.amount;
    }

    /**
     * Get amount as double (use with caution - may lose precision)
     */
    public double toDouble() {
        return this.amount.doubleValue();
    }

    private void validateSameCurrency(Money other) {
        if (other == null) {
            throw new IllegalArgumentException("Cannot operate with null Money");
        }
        if (!this.currency.equals(other.currency)) {
            throw new IllegalArgumentException(
                String.format("Currency mismatch: %s vs %s. Convert first.", 
                    this.currency, other.currency)
            );
        }
    }
}

