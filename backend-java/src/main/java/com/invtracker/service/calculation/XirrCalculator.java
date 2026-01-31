package com.invtracker.service.calculation;

import com.invtracker.domain.model.CashFlow;
import com.invtracker.domain.valueobject.Money;
import lombok.Builder;
import lombok.Getter;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

/**
 * XIRR (Extended Internal Rate of Return) Calculator.
 * 
 * Calculates the annualized rate of return for a series of cash flows
 * occurring at irregular intervals.
 * 
 * Uses Newton-Raphson method to solve:
 * Σ(CFi / (1 + XIRR)^((di - d0) / 365)) = 0
 * 
 * Where:
 * - CFi = Cash flow at date di (negative for investments, positive for returns)
 * - d0 = First cash flow date
 * - XIRR = Rate of return we're solving for
 * 
 * Sign Convention (Excel compatible):
 * - Negative: Money invested (cash outflow)
 * - Positive: Money received (cash inflow) or current portfolio value
 */
@Service
public class XirrCalculator {

    private static final int MAX_ITERATIONS = 100;
    private static final double TOLERANCE = 1e-7;
    private static final double INITIAL_GUESS = 0.1; // 10%
    private static final int RESULT_SCALE = 6;

    /**
     * Calculate XIRR from a list of cash flows.
     * 
     * @param cashFlows List of cash flows with dates and amounts
     * @return XIRR result with annualized return rate
     * @throws IllegalArgumentException if cash flows are invalid
     */
    public XirrResult calculate(List<CashFlowEntry> cashFlows) {
        validateCashFlows(cashFlows);

        // Sort by date
        List<CashFlowEntry> sorted = cashFlows.stream()
            .sorted(Comparator.comparing(CashFlowEntry::getDate))
            .collect(Collectors.toList());

        LocalDate startDate = sorted.get(0).getDate();
        
        // Convert to arrays for calculation
        double[] amounts = new double[sorted.size()];
        double[] yearFractions = new double[sorted.size()];
        
        for (int i = 0; i < sorted.size(); i++) {
            amounts[i] = sorted.get(i).getAmount().doubleValue();
            long days = ChronoUnit.DAYS.between(startDate, sorted.get(i).getDate());
            yearFractions[i] = days / 365.0;
        }

        // Newton-Raphson iteration
        double rate = INITIAL_GUESS;
        
        for (int i = 0; i < MAX_ITERATIONS; i++) {
            double f = calculateNpv(amounts, yearFractions, rate);
            double fPrime = calculateNpvDerivative(amounts, yearFractions, rate);
            
            if (Math.abs(fPrime) < 1e-10) {
                // Derivative too small, try different starting point
                rate = rate > 0 ? -0.1 : 0.3;
                continue;
            }
            
            double newRate = rate - f / fPrime;
            
            if (Math.abs(newRate - rate) < TOLERANCE) {
                return buildResult(sorted, newRate, i + 1);
            }
            
            rate = newRate;
            
            // Prevent extreme values
            if (rate < -0.99) rate = -0.99;
            if (rate > 10) rate = 10;
        }

        // Didn't converge - return best estimate with warning
        return buildResult(sorted, rate, MAX_ITERATIONS, "Calculation may not have fully converged");
    }

    /**
     * Calculate XIRR from CashFlow entities.
     */
    public XirrResult calculate(Collection<CashFlow> cashFlows) {
        List<CashFlowEntry> entries = cashFlows.stream()
            .map(cf -> new CashFlowEntry(cf.getFlowDate(), cf.getAmountInr()))
            .collect(Collectors.toList());
        return calculate(entries);
    }

    /**
     * Calculate portfolio XIRR given investments and current value.
     * 
     * @param investments List of investments (will be treated as negative)
     * @param currentValue Current portfolio value (will be added as positive on today's date)
     * @return XIRR result
     */
    public XirrResult calculatePortfolioXirr(
            List<CashFlowEntry> investments, 
            Money currentValue) {
        
        List<CashFlowEntry> allFlows = new ArrayList<>();
        
        // Add investments as negative (outflow)
        for (CashFlowEntry inv : investments) {
            BigDecimal amount = inv.getAmount().compareTo(BigDecimal.ZERO) > 0 
                ? inv.getAmount().negate() 
                : inv.getAmount();
            allFlows.add(new CashFlowEntry(inv.getDate(), amount));
        }
        
        // Add current value as positive (inflow)
        allFlows.add(new CashFlowEntry(LocalDate.now(), currentValue.getAmount()));
        
        return calculate(allFlows);
    }

    /**
     * Calculate XIRR with explicit list of dated amounts.
     */
    public XirrResult calculateFromDatedAmounts(Map<LocalDate, BigDecimal> datedAmounts) {
        List<CashFlowEntry> entries = datedAmounts.entrySet().stream()
            .map(e -> new CashFlowEntry(e.getKey(), e.getValue()))
            .collect(Collectors.toList());
        return calculate(entries);
    }

    // ========== Private Calculation Methods ==========

    /**
     * Calculate NPV (Net Present Value) at given rate.
     * NPV = Σ(CFi / (1 + rate)^ti)
     */
    private double calculateNpv(double[] amounts, double[] yearFractions, double rate) {
        double npv = 0;
        for (int i = 0; i < amounts.length; i++) {
            npv += amounts[i] / Math.pow(1 + rate, yearFractions[i]);
        }
        return npv;
    }

    /**
     * Calculate derivative of NPV with respect to rate.
     * d(NPV)/d(rate) = Σ(-ti × CFi / (1 + rate)^(ti + 1))
     */
    private double calculateNpvDerivative(double[] amounts, double[] yearFractions, double rate) {
        double derivative = 0;
        for (int i = 0; i < amounts.length; i++) {
            derivative -= yearFractions[i] * amounts[i] / Math.pow(1 + rate, yearFractions[i] + 1);
        }
        return derivative;
    }

    private void validateCashFlows(List<CashFlowEntry> cashFlows) {
        if (cashFlows == null || cashFlows.size() < 2) {
            throw new IllegalArgumentException("At least 2 cash flows are required for XIRR calculation");
        }

        boolean hasPositive = false;
        boolean hasNegative = false;

        for (CashFlowEntry cf : cashFlows) {
            if (cf.getDate() == null || cf.getAmount() == null) {
                throw new IllegalArgumentException("Cash flow date and amount cannot be null");
            }
            if (cf.getAmount().compareTo(BigDecimal.ZERO) > 0) hasPositive = true;
            if (cf.getAmount().compareTo(BigDecimal.ZERO) < 0) hasNegative = true;
        }

        if (!hasPositive || !hasNegative) {
            throw new IllegalArgumentException("XIRR requires at least one positive and one negative cash flow");
        }
    }

    private XirrResult buildResult(List<CashFlowEntry> cashFlows, double rate, int iterations) {
        return buildResult(cashFlows, rate, iterations, null);
    }

    private XirrResult buildResult(List<CashFlowEntry> cashFlows, double rate, int iterations, String warning) {
        BigDecimal totalInvested = BigDecimal.ZERO;
        BigDecimal totalReturns = BigDecimal.ZERO;
        
        for (CashFlowEntry cf : cashFlows) {
            if (cf.getAmount().compareTo(BigDecimal.ZERO) < 0) {
                totalInvested = totalInvested.add(cf.getAmount().abs());
            } else {
                totalReturns = totalReturns.add(cf.getAmount());
            }
        }

        LocalDate startDate = cashFlows.get(0).getDate();
        LocalDate endDate = cashFlows.get(cashFlows.size() - 1).getDate();
        long days = ChronoUnit.DAYS.between(startDate, endDate);
        double years = days / 365.0;

        BigDecimal absoluteReturn = BigDecimal.ZERO;
        if (totalInvested.compareTo(BigDecimal.ZERO) > 0) {
            absoluteReturn = totalReturns.subtract(totalInvested)
                .divide(totalInvested, 6, RoundingMode.HALF_UP)
                .multiply(BigDecimal.valueOf(100))
                .setScale(2, RoundingMode.HALF_UP);
        }

        return XirrResult.builder()
            .xirrRate(BigDecimal.valueOf(rate).setScale(RESULT_SCALE, RoundingMode.HALF_UP))
            .xirrPercentage(BigDecimal.valueOf(rate * 100).setScale(2, RoundingMode.HALF_UP))
            .totalInvested(Money.inr(totalInvested))
            .currentValue(Money.inr(totalReturns))
            .absoluteReturn(absoluteReturn)
            .startDate(startDate)
            .endDate(endDate)
            .durationYears(BigDecimal.valueOf(years).setScale(2, RoundingMode.HALF_UP))
            .iterationsUsed(iterations)
            .converged(iterations < MAX_ITERATIONS)
            .warning(warning)
            .build();
    }

    // ========== Result and Input Classes ==========

    /**
     * Simple cash flow entry with date and amount.
     */
    @Getter
    public static class CashFlowEntry {
        private final LocalDate date;
        private final BigDecimal amount;

        public CashFlowEntry(LocalDate date, BigDecimal amount) {
            this.date = Objects.requireNonNull(date, "Date cannot be null");
            this.amount = Objects.requireNonNull(amount, "Amount cannot be null");
        }

        public CashFlowEntry(LocalDate date, double amount) {
            this(date, BigDecimal.valueOf(amount));
        }

        /**
         * Create investment entry (negative amount)
         */
        public static CashFlowEntry investment(LocalDate date, BigDecimal amount) {
            return new CashFlowEntry(date, amount.abs().negate());
        }

        /**
         * Create return entry (positive amount)
         */
        public static CashFlowEntry returns(LocalDate date, BigDecimal amount) {
            return new CashFlowEntry(date, amount.abs());
        }
    }

    /**
     * Result of XIRR calculation.
     */
    @Getter
    @Builder
    public static class XirrResult {
        /**
         * XIRR as decimal (e.g., 0.12 for 12%)
         */
        private final BigDecimal xirrRate;
        
        /**
         * XIRR as percentage (e.g., 12.00 for 12%)
         */
        private final BigDecimal xirrPercentage;
        
        /**
         * Total amount invested (absolute value of negative cash flows)
         */
        private final Money totalInvested;
        
        /**
         * Current/final value (sum of positive cash flows)
         */
        private final Money currentValue;
        
        /**
         * Simple absolute return: (current - invested) / invested × 100
         */
        private final BigDecimal absoluteReturn;
        
        /**
         * First cash flow date
         */
        private final LocalDate startDate;
        
        /**
         * Last cash flow date
         */
        private final LocalDate endDate;
        
        /**
         * Investment duration in years
         */
        private final BigDecimal durationYears;
        
        /**
         * Number of iterations used in Newton-Raphson
         */
        private final int iterationsUsed;
        
        /**
         * Whether the calculation converged
         */
        private final boolean converged;
        
        /**
         * Warning message if any issues
         */
        private final String warning;

        /**
         * Check if returns are positive
         */
        public boolean isPositiveReturns() {
            return xirrRate.compareTo(BigDecimal.ZERO) > 0;
        }

        /**
         * Format XIRR as display string
         */
        public String formatXirr() {
            String sign = xirrPercentage.compareTo(BigDecimal.ZERO) >= 0 ? "+" : "";
            return sign + xirrPercentage.toPlainString() + "% p.a.";
        }
    }
}

