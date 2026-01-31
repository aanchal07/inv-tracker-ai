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
 * Calculator for mutual fund investment values.
 * 
 * Handles:
 * - Value calculation from units and NAV
 * - Gain/loss calculations
 * - SIP (Systematic Investment Plan) projections
 * - Units calculation from investment amount
 * 
 * Formula: Value = Units × NAV (Net Asset Value)
 */
@Service
public class MutualFundCalculator {

    private static final int OUTPUT_SCALE = 4;
    private static final int UNITS_SCALE = 6;
    private static final RoundingMode ROUNDING = RoundingMode.HALF_UP;

    /**
     * Calculate mutual fund value in INR.
     * 
     * @param units Number of units held
     * @param navInr NAV (Net Asset Value) per unit in INR
     * @return Fund value in INR
     */
    public Money calculateValue(BigDecimal units, BigDecimal navInr) {
        validateInputs(units, navInr);

        BigDecimal valueInr = units
            .multiply(navInr)
            .setScale(OUTPUT_SCALE, ROUNDING);

        return Money.inr(valueInr);
    }

    /**
     * Calculate mutual fund value from a ValueSnapshot.
     */
    public Money calculateValue(ValueSnapshot snapshot) {
        Objects.requireNonNull(snapshot, "Snapshot cannot be null");
        
        if (snapshot.getUnits() == null || snapshot.getNavInr() == null) {
            throw new IllegalArgumentException("Mutual fund snapshot must have units and NAV");
        }
        
        return calculateValue(snapshot.getUnits(), snapshot.getNavInr());
    }

    /**
     * Calculate units that can be purchased with given amount.
     * 
     * @param investmentAmount Amount to invest
     * @param navInr Current NAV
     * @return Number of units (fractional allowed)
     */
    public BigDecimal calculateUnits(Money investmentAmount, BigDecimal navInr) {
        Objects.requireNonNull(investmentAmount, "Investment amount cannot be null");
        Objects.requireNonNull(navInr, "NAV cannot be null");
        
        if (navInr.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("NAV must be positive");
        }
        
        return investmentAmount.getAmount()
            .divide(navInr, UNITS_SCALE, ROUNDING);
    }

    /**
     * Calculate gain/loss on mutual fund investment.
     * 
     * @param units Number of units held
     * @param currentNav Current NAV
     * @param averagePurchaseNav Average NAV at which units were purchased
     * @return Gain/loss details
     */
    public MutualFundGainLoss calculateGainLoss(
            BigDecimal units,
            BigDecimal currentNav,
            BigDecimal averagePurchaseNav) {
        
        validateInputs(units, currentNav);
        Objects.requireNonNull(averagePurchaseNav, "Average purchase NAV cannot be null");
        
        if (averagePurchaseNav.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Average purchase NAV must be positive");
        }

        Money currentValue = calculateValue(units, currentNav);
        Money purchaseValue = calculateValue(units, averagePurchaseNav);
        Money gainLoss = currentValue.subtract(purchaseValue);

        BigDecimal percentReturn = BigDecimal.ZERO;
        if (!purchaseValue.isZero()) {
            percentReturn = gainLoss.getAmount()
                .divide(purchaseValue.getAmount(), 6, ROUNDING)
                .multiply(BigDecimal.valueOf(100))
                .setScale(2, ROUNDING);
        }

        return MutualFundGainLoss.builder()
            .currentValue(currentValue)
            .purchaseValue(purchaseValue)
            .gainLoss(gainLoss)
            .currentNav(currentNav)
            .averagePurchaseNav(averagePurchaseNav)
            .percentReturn(percentReturn)
            .isProfit(gainLoss.isPositive())
            .build();
    }

    /**
     * Calculate average NAV from multiple purchases.
     * 
     * Uses weighted average: Total Investment / Total Units
     * 
     * @param totalInvestment Total amount invested
     * @param totalUnits Total units purchased
     * @return Weighted average NAV
     */
    public BigDecimal calculateAverageNav(Money totalInvestment, BigDecimal totalUnits) {
        if (totalUnits.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Total units must be positive");
        }
        
        return totalInvestment.getAmount()
            .divide(totalUnits, OUTPUT_SCALE, ROUNDING);
    }

    /**
     * Calculate SIP returns projection.
     * 
     * @param monthlyInvestment Monthly SIP amount
     * @param expectedAnnualReturn Expected annual return rate (e.g., 0.12 for 12%)
     * @param months Number of months
     * @return SIP projection details
     */
    public SipProjection calculateSipReturns(
            Money monthlyInvestment,
            BigDecimal expectedAnnualReturn,
            int months) {
        
        Objects.requireNonNull(monthlyInvestment, "Monthly investment cannot be null");
        Objects.requireNonNull(expectedAnnualReturn, "Expected return cannot be null");
        
        if (months <= 0) {
            throw new IllegalArgumentException("Number of months must be positive");
        }

        Money totalInvestment = monthlyInvestment.multiply(months);
        
        // Handle zero expected return case
        if (expectedAnnualReturn.compareTo(BigDecimal.ZERO) == 0) {
            return SipProjection.builder()
                .monthlyInvestment(monthlyInvestment)
                .totalInvestment(totalInvestment)
                .maturityValue(totalInvestment)
                .estimatedReturns(Money.zeroInr())
                .durationMonths(months)
                .expectedAnnualReturn(BigDecimal.ZERO)
                .absoluteReturn(BigDecimal.ZERO)
                .build();
        }

        // Monthly rate
        BigDecimal monthlyRate = expectedAnnualReturn
            .divide(BigDecimal.valueOf(12), 10, ROUNDING);

        // Future Value of SIP: P × [(1+r)^n - 1] / r × (1+r)
        BigDecimal p = monthlyInvestment.getAmount();
        BigDecimal onePlusR = BigDecimal.ONE.add(monthlyRate);
        
        // (1+r)^n
        double compoundFactor = Math.pow(onePlusR.doubleValue(), months);
        
        // FV = P × [(1+r)^n - 1] / r × (1+r)
        BigDecimal numerator = BigDecimal.valueOf(compoundFactor - 1);
        BigDecimal futureValue = p
            .multiply(numerator)
            .divide(monthlyRate, OUTPUT_SCALE, ROUNDING)
            .multiply(onePlusR)
            .setScale(OUTPUT_SCALE, ROUNDING);

        Money maturityValue = Money.inr(futureValue);
        Money estimatedReturns = maturityValue.subtract(totalInvestment);

        BigDecimal absoluteReturn = BigDecimal.ZERO;
        if (!totalInvestment.isZero()) {
            absoluteReturn = estimatedReturns.getAmount()
                .divide(totalInvestment.getAmount(), 4, ROUNDING)
                .multiply(BigDecimal.valueOf(100))
                .setScale(2, ROUNDING);
        }

        return SipProjection.builder()
            .monthlyInvestment(monthlyInvestment)
            .totalInvestment(totalInvestment)
            .maturityValue(maturityValue)
            .estimatedReturns(estimatedReturns)
            .durationMonths(months)
            .expectedAnnualReturn(expectedAnnualReturn.multiply(BigDecimal.valueOf(100)))
            .absoluteReturn(absoluteReturn)
            .build();
    }

    // ========== Validation ==========

    private void validateInputs(BigDecimal units, BigDecimal nav) {
        Objects.requireNonNull(units, "Units cannot be null");
        Objects.requireNonNull(nav, "NAV cannot be null");
        
        if (units.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Units cannot be negative");
        }
        if (nav.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("NAV cannot be negative");
        }
    }

    // ========== Result Classes ==========

    /**
     * Result object for mutual fund gain/loss calculation.
     */
    @Getter
    @Builder
    public static class MutualFundGainLoss {
        private final Money currentValue;
        private final Money purchaseValue;
        private final Money gainLoss;
        private final BigDecimal currentNav;
        private final BigDecimal averagePurchaseNav;
        private final BigDecimal percentReturn;
        private final boolean isProfit;
    }

    /**
     * Result object for SIP projection.
     */
    @Getter
    @Builder
    public static class SipProjection {
        private final Money monthlyInvestment;
        private final Money totalInvestment;
        private final Money maturityValue;
        private final Money estimatedReturns;
        private final int durationMonths;
        private final BigDecimal expectedAnnualReturn;
        private final BigDecimal absoluteReturn;
    }
}

