package com.invtracker.service.calculation;

import com.invtracker.domain.model.FixedDepositDetails;
import com.invtracker.domain.valueobject.InterestRate;
import com.invtracker.domain.valueobject.Money;
import lombok.Builder;
import lombok.Getter;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * Calculator for Fixed Deposit financial calculations.
 * 
 * Provides:
 * - Maturity amount calculation (compound interest)
 * - Current accrued value calculation
 * - Quarterly interest breakdown (for tax planning)
 * - Interest earned calculation
 * 
 * All calculations use BigDecimal for precision.
 * 
 * Formula: A = P(1 + r/n)^(nt)
 * where:
 *   A = Maturity amount
 *   P = Principal
 *   r = Annual interest rate (as decimal)
 *   n = Compounding frequency per year
 *   t = Time in years
 */
@Service
public class FixedDepositCalculator {

    private static final int CALCULATION_SCALE = 10;
    private static final int OUTPUT_SCALE = 4;
    private static final MathContext MATH_CONTEXT = new MathContext(15, RoundingMode.HALF_UP);

    /**
     * Calculate maturity amount using compound interest.
     * 
     * @param principal Initial investment amount
     * @param annualRate Annual interest rate
     * @param startDate FD start date
     * @param maturityDate FD maturity date
     * @param compoundingFrequency Times interest compounds per year (4 for quarterly)
     * @return Maturity amount
     */
    public Money calculateMaturityAmount(
            Money principal,
            InterestRate annualRate,
            LocalDate startDate,
            LocalDate maturityDate,
            int compoundingFrequency) {
        
        validateInputs(principal, annualRate, startDate, maturityDate, compoundingFrequency);

        BigDecimal p = principal.getAmount();
        BigDecimal r = annualRate.asDecimal();
        int n = compoundingFrequency;
        
        // Calculate time in years
        long days = ChronoUnit.DAYS.between(startDate, maturityDate);
        BigDecimal t = BigDecimal.valueOf(days).divide(BigDecimal.valueOf(365), CALCULATION_SCALE, RoundingMode.HALF_UP);

        // A = P(1 + r/n)^(nt)
        BigDecimal ratePerPeriod = r.divide(BigDecimal.valueOf(n), CALCULATION_SCALE, RoundingMode.HALF_UP);
        BigDecimal base = BigDecimal.ONE.add(ratePerPeriod);
        BigDecimal exponent = BigDecimal.valueOf(n).multiply(t);
        
        // Use pow with double for fractional exponents, then convert back
        double baseDouble = base.doubleValue();
        double exponentDouble = exponent.doubleValue();
        BigDecimal compoundFactor = BigDecimal.valueOf(Math.pow(baseDouble, exponentDouble));
        
        BigDecimal maturityAmount = p.multiply(compoundFactor)
            .setScale(OUTPUT_SCALE, RoundingMode.HALF_UP);

        return Money.of(maturityAmount, principal.getCurrency());
    }

    /**
     * Calculate maturity amount from FixedDepositDetails entity.
     */
    public Money calculateMaturityAmount(FixedDepositDetails fd) {
        Objects.requireNonNull(fd, "Fixed deposit details cannot be null");
        
        return calculateMaturityAmount(
            Money.of(fd.getPrincipal(), "INR"),
            InterestRate.ofPercent(fd.getInterestRate()),
            fd.getStartDate(),
            fd.getMaturityDate(),
            fd.getCompoundingFrequencyPerYear()
        );
    }

    /**
     * Calculate current value of FD (principal + accrued interest as of today).
     * 
     * @param principal Initial investment amount
     * @param annualRate Annual interest rate
     * @param startDate FD start date
     * @param compoundingFrequency Times interest compounds per year
     * @return Current value including accrued interest
     */
    public Money calculateCurrentValue(
            Money principal,
            InterestRate annualRate,
            LocalDate startDate,
            int compoundingFrequency) {
        
        LocalDate today = LocalDate.now();
        
        if (today.isBefore(startDate) || today.isEqual(startDate)) {
            return principal;
        }
        
        return calculateMaturityAmount(principal, annualRate, startDate, today, compoundingFrequency);
    }

    /**
     * Calculate current value from FixedDepositDetails entity.
     */
    public Money calculateCurrentValue(FixedDepositDetails fd) {
        Objects.requireNonNull(fd, "Fixed deposit details cannot be null");
        
        LocalDate today = LocalDate.now();
        LocalDate effectiveEndDate = today;
        if (effectiveEndDate.isAfter(fd.getMaturityDate())) {
            effectiveEndDate = fd.getMaturityDate();
        }
        
        // If effective end date is before or equal to start date, return principal (no interest accrued yet)
        if (effectiveEndDate.isBefore(fd.getStartDate()) || effectiveEndDate.isEqual(fd.getStartDate())) {
            return Money.of(fd.getPrincipal(), "INR");
        }
        
        return calculateMaturityAmount(
            Money.of(fd.getPrincipal(), "INR"),
            InterestRate.ofPercent(fd.getInterestRate()),
            fd.getStartDate(),
            effectiveEndDate,
            fd.getCompoundingFrequencyPerYear()
        );
    }

    /**
     * Calculate total interest earned.
     */
    public Money calculateInterestEarned(
            Money principal,
            InterestRate annualRate,
            LocalDate startDate,
            LocalDate maturityDate,
            int compoundingFrequency) {
        
        Money maturityAmount = calculateMaturityAmount(principal, annualRate, startDate, maturityDate, compoundingFrequency);
        return maturityAmount.subtract(principal);
    }

    /**
     * Calculate quarterly interest breakdown for financial year tax planning.
     * 
     * Financial Year: April 1 to March 31
     * Q1: Apr-Jun, Q2: Jul-Sep, Q3: Oct-Dec, Q4: Jan-Mar
     * 
     * @param principal Initial investment
     * @param annualRate Annual interest rate
     * @param startDate FD start date
     * @param maturityDate FD maturity date
     * @return List of quarterly interest breakdowns
     */
    public List<QuarterlyInterest> calculateQuarterlyBreakdown(
            Money principal,
            InterestRate annualRate,
            LocalDate startDate,
            LocalDate maturityDate) {
        
        validateInputs(principal, annualRate, startDate, maturityDate, 4);
        
        List<QuarterlyInterest> quarters = new ArrayList<>();
        BigDecimal p = principal.getAmount();
        BigDecimal dailyRate = annualRate.asDecimal().divide(BigDecimal.valueOf(365), CALCULATION_SCALE, RoundingMode.HALF_UP);
        
        // Determine starting financial year
        int startYear = getFinancialYear(startDate);
        int endYear = getFinancialYear(maturityDate);
        
        BigDecimal runningInterest = BigDecimal.ZERO;
        
        for (int fy = startYear; fy <= endYear; fy++) {
            List<FinancialQuarter> fyQuarters = getFinancialYearQuarters(fy);
            
            for (FinancialQuarter quarter : fyQuarters) {
                // Calculate overlap between FD period and quarter
                LocalDate overlapStart = startDate.isAfter(quarter.startDate) ? startDate : quarter.startDate;
                LocalDate overlapEnd = maturityDate.isBefore(quarter.endDate) ? maturityDate : quarter.endDate;
                
                if (!overlapStart.isAfter(overlapEnd) && !overlapStart.isAfter(maturityDate) && !overlapEnd.isBefore(startDate)) {
                    long daysInQuarter = ChronoUnit.DAYS.between(overlapStart, overlapEnd) + 1;
                    
                    if (daysInQuarter > 0) {
                        // Simple interest for the quarter (on original principal)
                        BigDecimal quarterInterest = p.multiply(dailyRate)
                            .multiply(BigDecimal.valueOf(daysInQuarter))
                            .setScale(OUTPUT_SCALE, RoundingMode.HALF_UP);
                        
                        runningInterest = runningInterest.add(quarterInterest);
                        
                        quarters.add(QuarterlyInterest.builder()
                            .financialYear(fy)
                            .quarter(quarter.name)
                            .quarterLabel(quarter.label)
                            .periodStart(overlapStart)
                            .periodEnd(overlapEnd)
                            .daysInPeriod((int) daysInQuarter)
                            .principal(Money.of(p, principal.getCurrency()))
                            .interestEarned(Money.of(quarterInterest, principal.getCurrency()))
                            .cumulativeInterest(Money.of(runningInterest, principal.getCurrency()))
                            .currentValue(Money.of(p.add(runningInterest), principal.getCurrency()))
                            .build());
                    }
                }
                
                // Stop if we've passed maturity
                if (quarter.endDate.isAfter(maturityDate)) {
                    break;
                }
            }
        }
        
        return quarters;
    }

    /**
     * Calculate quarterly breakdown from FixedDepositDetails entity.
     */
    public List<QuarterlyInterest> calculateQuarterlyBreakdown(FixedDepositDetails fd) {
        Objects.requireNonNull(fd, "Fixed deposit details cannot be null");
        
        return calculateQuarterlyBreakdown(
            Money.of(fd.getPrincipal(), "INR"),
            InterestRate.ofPercent(fd.getInterestRate()),
            fd.getStartDate(),
            fd.getMaturityDate()
        );
    }

    /**
     * Calculate TDS (Tax Deducted at Source) on interest.
     * TDS is deducted at 10% if interest exceeds ₹40,000/year (₹50,000 for senior citizens).
     * 
     * @param interestEarned Total interest earned
     * @param tdsRate TDS rate (typically 0.10 for 10%)
     * @return TDS amount
     */
    public Money calculateTDS(Money interestEarned, BigDecimal tdsRate) {
        if (interestEarned.isNegative() || interestEarned.isZero()) {
            return Money.zero(interestEarned.getCurrency());
        }
        return interestEarned.multiply(tdsRate);
    }

    /**
     * Calculate net amount after TDS deduction.
     */
    public Money calculateNetMaturityAmount(
            Money principal,
            InterestRate annualRate,
            LocalDate startDate,
            LocalDate maturityDate,
            int compoundingFrequency,
            BigDecimal tdsRate) {
        
        Money maturityAmount = calculateMaturityAmount(principal, annualRate, startDate, maturityDate, compoundingFrequency);
        Money interest = maturityAmount.subtract(principal);
        Money tds = calculateTDS(interest, tdsRate);
        
        return maturityAmount.subtract(tds);
    }

    // ========== Helper Methods ==========

    private void validateInputs(Money principal, InterestRate rate, LocalDate startDate, LocalDate endDate, int frequency) {
        Objects.requireNonNull(principal, "Principal cannot be null");
        Objects.requireNonNull(rate, "Interest rate cannot be null");
        Objects.requireNonNull(startDate, "Start date cannot be null");
        Objects.requireNonNull(endDate, "End date cannot be null");
        
        if (principal.isNegative() || principal.isZero()) {
            throw new IllegalArgumentException("Principal must be positive");
        }
        if (rate.isZero()) {
            throw new IllegalArgumentException("Interest rate must be positive");
        }
        if (!endDate.isAfter(startDate)) {
            throw new IllegalArgumentException("End date must be after start date");
        }
        if (frequency <= 0) {
            throw new IllegalArgumentException("Compounding frequency must be positive");
        }
    }

    /**
     * Get financial year for a date.
     * FY runs April 1 to March 31.
     * FY 2024 = April 1, 2024 to March 31, 2025
     */
    private int getFinancialYear(LocalDate date) {
        return date.getMonthValue() >= 4 ? date.getYear() : date.getYear() - 1;
    }

    /**
     * Get all quarters for a financial year.
     */
    private List<FinancialQuarter> getFinancialYearQuarters(int fy) {
        return List.of(
            new FinancialQuarter("Q1", "Apr-Jun", 
                LocalDate.of(fy, 4, 1), LocalDate.of(fy, 6, 30)),
            new FinancialQuarter("Q2", "Jul-Sep", 
                LocalDate.of(fy, 7, 1), LocalDate.of(fy, 9, 30)),
            new FinancialQuarter("Q3", "Oct-Dec", 
                LocalDate.of(fy, 10, 1), LocalDate.of(fy, 12, 31)),
            new FinancialQuarter("Q4", "Jan-Mar", 
                LocalDate.of(fy + 1, 1, 1), LocalDate.of(fy + 1, 3, 31))
        );
    }

    // ========== Inner Classes ==========

    private record FinancialQuarter(String name, String label, LocalDate startDate, LocalDate endDate) {}

    /**
     * Result object for quarterly interest breakdown.
     */
    @Getter
    @Builder
    public static class QuarterlyInterest {
        private final int financialYear;
        private final String quarter;
        private final String quarterLabel;
        private final LocalDate periodStart;
        private final LocalDate periodEnd;
        private final int daysInPeriod;
        private final Money principal;
        private final Money interestEarned;
        private final Money cumulativeInterest;
        private final Money currentValue;

        /**
         * Get financial year display string (e.g., "FY 2024-25")
         */
        public String getFinancialYearDisplay() {
            int endYear = (financialYear + 1) % 100;
            return String.format("FY %d-%02d", financialYear, endYear);
        }
    }
}

