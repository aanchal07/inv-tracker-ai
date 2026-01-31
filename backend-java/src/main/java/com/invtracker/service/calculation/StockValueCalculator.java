package com.invtracker.service.calculation;

import com.invtracker.domain.model.ValueSnapshot;
import com.invtracker.domain.valueobject.Money;
import lombok.Builder;
import lombok.Getter;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Objects;

/**
 * Calculator for stock investment values.
 * 
 * Handles:
 * - Value calculation in INR from USD prices
 * - Gain/loss calculations
 * - Returns calculations
 * 
 * Formula: Value INR = Quantity × Unit Price (USD) × Exchange Rate (USD/INR)
 */
@Service
public class StockValueCalculator {

    private static final int OUTPUT_SCALE = 4;
    private static final RoundingMode ROUNDING = RoundingMode.HALF_UP;

    /**
     * Calculate stock value in INR.
     * 
     * @param quantity Number of shares held
     * @param unitPriceUsd Price per share in USD
     * @param exchangeRate USD to INR exchange rate
     * @return Stock value in INR
     */
    public Money calculateValueInr(
            BigDecimal quantity,
            BigDecimal unitPriceUsd,
            BigDecimal exchangeRate) {
        
        validateInputs(quantity, unitPriceUsd, exchangeRate);

        BigDecimal valueInr = quantity
            .multiply(unitPriceUsd)
            .multiply(exchangeRate)
            .setScale(OUTPUT_SCALE, ROUNDING);

        return Money.inr(valueInr);
    }

    /**
     * Calculate stock value from a ValueSnapshot.
     */
    public Money calculateValueInr(ValueSnapshot snapshot) {
        Objects.requireNonNull(snapshot, "Snapshot cannot be null");
        
        if (snapshot.getQuantity() == null || 
            snapshot.getUnitPriceUsd() == null || 
            snapshot.getExchangeRate() == null) {
            throw new IllegalArgumentException("Stock snapshot must have quantity, unit price, and exchange rate");
        }
        
        return calculateValueInr(
            snapshot.getQuantity(),
            snapshot.getUnitPriceUsd(),
            snapshot.getExchangeRate()
        );
    }

    /**
     * Calculate stock value in USD.
     */
    public Money calculateValueUsd(BigDecimal quantity, BigDecimal unitPriceUsd) {
        Objects.requireNonNull(quantity, "Quantity cannot be null");
        Objects.requireNonNull(unitPriceUsd, "Unit price cannot be null");
        
        if (quantity.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Quantity cannot be negative");
        }
        
        return Money.usd(quantity.multiply(unitPriceUsd).setScale(OUTPUT_SCALE, ROUNDING));
    }

    /**
     * Calculate gain/loss on stock investment.
     */
    public StockGainLoss calculateGainLoss(
            BigDecimal quantity,
            BigDecimal currentPriceUsd,
            BigDecimal purchasePriceUsd,
            BigDecimal currentExchangeRate,
            BigDecimal purchaseExchangeRate) {
        
        validateInputs(quantity, currentPriceUsd, currentExchangeRate);
        validateInputs(quantity, purchasePriceUsd, purchaseExchangeRate);

        // Calculate values
        Money currentValueInr = calculateValueInr(quantity, currentPriceUsd, currentExchangeRate);
        Money purchaseValueInr = calculateValueInr(quantity, purchasePriceUsd, purchaseExchangeRate);
        
        Money currentValueUsd = calculateValueUsd(quantity, currentPriceUsd);
        Money purchaseValueUsd = calculateValueUsd(quantity, purchasePriceUsd);

        // Calculate gain/loss
        Money gainLossInr = currentValueInr.subtract(purchaseValueInr);
        Money gainLossUsd = currentValueUsd.subtract(purchaseValueUsd);

        // Calculate percentage return
        BigDecimal percentReturnInr = BigDecimal.ZERO;
        BigDecimal percentReturnUsd = BigDecimal.ZERO;
        
        if (!purchaseValueInr.isZero()) {
            percentReturnInr = gainLossInr.getAmount()
                .divide(purchaseValueInr.getAmount(), 6, ROUNDING)
                .multiply(BigDecimal.valueOf(100))
                .setScale(2, ROUNDING);
        }
        
        if (!purchaseValueUsd.isZero()) {
            percentReturnUsd = gainLossUsd.getAmount()
                .divide(purchaseValueUsd.getAmount(), 6, ROUNDING)
                .multiply(BigDecimal.valueOf(100))
                .setScale(2, ROUNDING);
        }

        return StockGainLoss.builder()
            .currentValueInr(currentValueInr)
            .purchaseValueInr(purchaseValueInr)
            .gainLossInr(gainLossInr)
            .currentValueUsd(currentValueUsd)
            .purchaseValueUsd(purchaseValueUsd)
            .gainLossUsd(gainLossUsd)
            .percentReturnInr(percentReturnInr)
            .percentReturnUsd(percentReturnUsd)
            .isProfit(gainLossInr.isPositive())
            .build();
    }

    /**
     * Calculate implied exchange rate from INR and USD values.
     * Useful for reconciliation.
     */
    public BigDecimal calculateImpliedExchangeRate(Money valueInr, Money valueUsd) {
        if (valueUsd.isZero()) {
            throw new IllegalArgumentException("Cannot calculate exchange rate with zero USD value");
        }
        return valueInr.getAmount()
            .divide(valueUsd.getAmount(), OUTPUT_SCALE, ROUNDING);
    }

    /**
     * Calculate quantity that can be purchased with given amount.
     */
    public BigDecimal calculateAffordableQuantity(
            Money budgetInr,
            BigDecimal pricePerShareUsd,
            BigDecimal exchangeRate) {
        
        if (pricePerShareUsd.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Price per share must be positive");
        }
        
        BigDecimal costPerShareInr = pricePerShareUsd.multiply(exchangeRate);
        return budgetInr.getAmount()
            .divide(costPerShareInr, 6, ROUNDING);
    }

    // ========== Validation ==========

    private void validateInputs(BigDecimal quantity, BigDecimal unitPrice, BigDecimal exchangeRate) {
        Objects.requireNonNull(quantity, "Quantity cannot be null");
        Objects.requireNonNull(unitPrice, "Unit price cannot be null");
        Objects.requireNonNull(exchangeRate, "Exchange rate cannot be null");
        
        if (quantity.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Quantity cannot be negative");
        }
        if (unitPrice.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Unit price cannot be negative");
        }
        if (exchangeRate.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Exchange rate must be positive");
        }
    }

    // ========== Result Classes ==========

    /**
     * Result object for stock gain/loss calculation.
     */
    @Getter
    @Builder
    public static class StockGainLoss {
        private final Money currentValueInr;
        private final Money purchaseValueInr;
        private final Money gainLossInr;
        private final Money currentValueUsd;
        private final Money purchaseValueUsd;
        private final Money gainLossUsd;
        private final BigDecimal percentReturnInr;
        private final BigDecimal percentReturnUsd;
        private final boolean isProfit;
    }
}

