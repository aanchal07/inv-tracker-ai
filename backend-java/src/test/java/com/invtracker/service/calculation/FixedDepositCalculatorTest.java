package com.invtracker.service.calculation;

import com.invtracker.domain.valueobject.InterestRate;
import com.invtracker.domain.valueobject.Money;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.*;

/**
 * Comprehensive tests for FixedDepositCalculator.
 * 
 * These tests verify financial calculation correctness which is critical
 * for the application. All expected values are manually calculated or
 * verified against Excel/financial calculators.
 */
@DisplayName("FixedDepositCalculator")
class FixedDepositCalculatorTest {

    private FixedDepositCalculator calculator;

    @BeforeEach
    void setUp() {
        calculator = new FixedDepositCalculator();
    }

    @Nested
    @DisplayName("Maturity Amount Calculation")
    class MaturityAmountTests {

        @Test
        @DisplayName("should calculate maturity for 1 year quarterly compounding")
        void shouldCalculateMaturityForOneYear() {
            // Given
            Money principal = Money.inr(100000);
            InterestRate rate = InterestRate.ofPercent(7.5);
            LocalDate start = LocalDate.of(2024, 1, 1);
            LocalDate maturity = LocalDate.of(2025, 1, 1);
            int compoundingFreq = 4; // Quarterly

            // When
            Money result = calculator.calculateMaturityAmount(principal, rate, start, maturity, compoundingFreq);

            // Then: ~7.7% return
            assertThat(result.getAmount())
                .isCloseTo(new BigDecimal("107700"), within(new BigDecimal("100.00")));
            assertThat(result.getCurrency()).isEqualTo("INR");
        }

        @Test
        @DisplayName("should calculate maturity for 2 years quarterly compounding")
        void shouldCalculateMaturityForTwoYears() {
            // Given
            Money principal = Money.inr(500000);
            InterestRate rate = InterestRate.ofPercent(8.0);
            LocalDate start = LocalDate.of(2024, 1, 1);
            LocalDate maturity = LocalDate.of(2026, 1, 1);
            int compoundingFreq = 4;

            // When
            Money result = calculator.calculateMaturityAmount(principal, rate, start, maturity, compoundingFreq);

            // Then: ~17% return over 2 years
            assertThat(result.getAmount())
                .isCloseTo(new BigDecimal("585900"), within(new BigDecimal("500.00")));
        }

        @Test
        @DisplayName("should calculate maturity with annual compounding")
        void shouldCalculateWithAnnualCompounding() {
            // Given
            Money principal = Money.inr(100000);
            InterestRate rate = InterestRate.ofPercent(10.0);
            LocalDate start = LocalDate.of(2024, 1, 1);
            LocalDate maturity = LocalDate.of(2025, 1, 1);
            int compoundingFreq = 1; // Annual

            // When
            Money result = calculator.calculateMaturityAmount(principal, rate, start, maturity, compoundingFreq);

            // Then: ~10% return
            assertThat(result.getAmount())
                .isCloseTo(new BigDecimal("110000"), within(new BigDecimal("100.00")));
        }

        @Test
        @DisplayName("should calculate maturity with monthly compounding")
        void shouldCalculateWithMonthlyCompounding() {
            // Given
            Money principal = Money.inr(100000);
            InterestRate rate = InterestRate.ofPercent(12.0);
            LocalDate start = LocalDate.of(2024, 1, 1);
            LocalDate maturity = LocalDate.of(2025, 1, 1);
            int compoundingFreq = 12; // Monthly

            // When
            Money result = calculator.calculateMaturityAmount(principal, rate, start, maturity, compoundingFreq);

            // Then: ~12.7% return with monthly compounding
            assertThat(result.getAmount())
                .isCloseTo(new BigDecimal("112700"), within(new BigDecimal("100.00")));
        }

        @Test
        @DisplayName("should handle fractional years correctly")
        void shouldHandleFractionalYears() {
            // Given: 6 months FD
            Money principal = Money.inr(100000);
            InterestRate rate = InterestRate.ofPercent(8.0);
            LocalDate start = LocalDate.of(2024, 1, 1);
            LocalDate maturity = LocalDate.of(2024, 7, 1); // ~182 days
            int compoundingFreq = 4;

            // When
            Money result = calculator.calculateMaturityAmount(principal, rate, start, maturity, compoundingFreq);

            // Then
            // Approximately 2 quarters of compounding
            assertThat(result.getAmount())
                .isCloseTo(new BigDecimal("104040"), within(new BigDecimal("50.00")));
        }

        @Test
        @DisplayName("should handle large principal amounts")
        void shouldHandleLargePrincipal() {
            // Given
            Money principal = Money.inr(10000000); // 1 Crore
            InterestRate rate = InterestRate.ofPercent(7.0);
            LocalDate start = LocalDate.of(2024, 1, 1);
            LocalDate maturity = LocalDate.of(2029, 1, 1); // 5 years
            int compoundingFreq = 4;

            // When
            Money result = calculator.calculateMaturityAmount(principal, rate, start, maturity, compoundingFreq);

            // Then: ~41% return over 5 years
            assertThat(result.getAmount())
                .isCloseTo(new BigDecimal("14150000"), within(new BigDecimal("10000.00")));
            assertThat(result.isGreaterThan(principal)).isTrue();
        }
    }

    @Nested
    @DisplayName("Input Validation")
    class ValidationTests {

        @Test
        @DisplayName("should reject null principal")
        void shouldRejectNullPrincipal() {
            assertThatThrownBy(() -> calculator.calculateMaturityAmount(
                null,
                InterestRate.ofPercent(7.5),
                LocalDate.of(2024, 1, 1),
                LocalDate.of(2025, 1, 1),
                4
            )).isInstanceOf(NullPointerException.class);
        }

        @Test
        @DisplayName("should reject zero principal")
        void shouldRejectZeroPrincipal() {
            assertThatThrownBy(() -> calculator.calculateMaturityAmount(
                Money.inr(0),
                InterestRate.ofPercent(7.5),
                LocalDate.of(2024, 1, 1),
                LocalDate.of(2025, 1, 1),
                4
            )).isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Principal must be positive");
        }

        @Test
        @DisplayName("should reject maturity before start")
        void shouldRejectMaturityBeforeStart() {
            assertThatThrownBy(() -> calculator.calculateMaturityAmount(
                Money.inr(100000),
                InterestRate.ofPercent(7.5),
                LocalDate.of(2025, 1, 1),
                LocalDate.of(2024, 1, 1), // Before start
                4
            )).isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("End date must be after start date");
        }

        @Test
        @DisplayName("should reject invalid compounding frequency")
        void shouldRejectInvalidCompoundingFrequency() {
            assertThatThrownBy(() -> calculator.calculateMaturityAmount(
                Money.inr(100000),
                InterestRate.ofPercent(7.5),
                LocalDate.of(2024, 1, 1),
                LocalDate.of(2025, 1, 1),
                0 // Invalid
            )).isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Compounding frequency must be positive");
        }
    }

    @Nested
    @DisplayName("Interest Earned Calculation")
    class InterestEarnedTests {

        @Test
        @DisplayName("should calculate interest earned correctly")
        void shouldCalculateInterestEarned() {
            // Given
            Money principal = Money.inr(100000);
            InterestRate rate = InterestRate.ofPercent(7.5);
            LocalDate start = LocalDate.of(2024, 1, 1);
            LocalDate maturity = LocalDate.of(2025, 1, 1);

            // When
            Money interest = calculator.calculateInterestEarned(principal, rate, start, maturity, 4);

            // Then: ~7.7% interest
            assertThat(interest.getAmount())
                .isCloseTo(new BigDecimal("7700"), within(new BigDecimal("100.00")));
        }
    }

    @Nested
    @DisplayName("TDS Calculation")
    class TDSTests {

        @Test
        @DisplayName("should calculate TDS at 10%")
        void shouldCalculateTDS() {
            // Given
            Money interest = Money.inr(75000);
            BigDecimal tdsRate = new BigDecimal("0.10"); // 10%

            // When
            Money tds = calculator.calculateTDS(interest, tdsRate);

            // Then
            assertThat(tds.getAmount()).isEqualByComparingTo(new BigDecimal("7500"));
        }

        @Test
        @DisplayName("should return zero TDS for zero interest")
        void shouldReturnZeroTDSForZeroInterest() {
            Money tds = calculator.calculateTDS(Money.inr(0), new BigDecimal("0.10"));
            assertThat(tds.isZero()).isTrue();
        }

        @Test
        @DisplayName("should calculate net maturity after TDS")
        void shouldCalculateNetMaturityAfterTDS() {
            // Given
            Money principal = Money.inr(500000);
            InterestRate rate = InterestRate.ofPercent(7.5);
            LocalDate start = LocalDate.of(2024, 1, 1);
            LocalDate maturity = LocalDate.of(2025, 1, 1);
            BigDecimal tdsRate = new BigDecimal("0.10");

            // When
            Money net = calculator.calculateNetMaturityAmount(principal, rate, start, maturity, 4, tdsRate);

            // Then
            // Maturity ≈ 538592.97, Interest ≈ 38592.97, TDS ≈ 3859.30, Net ≈ 534733.67
            Money maturityAmount = calculator.calculateMaturityAmount(principal, rate, start, maturity, 4);
            Money interest = maturityAmount.subtract(principal);
            Money expectedNet = maturityAmount.subtract(interest.multiply(tdsRate));
            
            assertThat(net.getAmount())
                .isCloseTo(expectedNet.getAmount(), within(new BigDecimal("1.00")));
        }
    }

    @Nested
    @DisplayName("Quarterly Breakdown")
    class QuarterlyBreakdownTests {

        @Test
        @DisplayName("should generate quarterly breakdown for full financial year")
        void shouldGenerateQuarterlyBreakdownForFullYear() {
            // Given: FD from April 2024 to March 2025 (full FY)
            Money principal = Money.inr(100000);
            InterestRate rate = InterestRate.ofPercent(7.5);
            LocalDate start = LocalDate.of(2024, 4, 1);
            LocalDate maturity = LocalDate.of(2025, 3, 31);

            // When
            List<FixedDepositCalculator.QuarterlyInterest> quarters = 
                calculator.calculateQuarterlyBreakdown(principal, rate, start, maturity);

            // Then
            assertThat(quarters).hasSize(4);
            
            // Verify first quarter
            var q1 = quarters.get(0);
            assertThat(q1.getFinancialYear()).isEqualTo(2024);
            assertThat(q1.getQuarter()).isEqualTo("Q1");
            assertThat(q1.getQuarterLabel()).isEqualTo("Apr-Jun");
            assertThat(q1.getInterestEarned().isPositive()).isTrue();
            
            // Verify cumulative interest increases
            for (int i = 1; i < quarters.size(); i++) {
                assertThat(quarters.get(i).getCumulativeInterest().getAmount())
                    .isGreaterThan(quarters.get(i - 1).getCumulativeInterest().getAmount());
            }
            
            // Verify final value is approximately principal + year's interest
            var lastQuarter = quarters.get(quarters.size() - 1);
            assertThat(lastQuarter.getCurrentValue().getAmount())
                .isCloseTo(new BigDecimal("107500"), within(new BigDecimal("100.00")));
        }

        @Test
        @DisplayName("should handle FD starting mid-quarter")
        void shouldHandleFDStartingMidQuarter() {
            // Given: FD starting May 15 (middle of Q1)
            Money principal = Money.inr(100000);
            InterestRate rate = InterestRate.ofPercent(7.5);
            LocalDate start = LocalDate.of(2024, 5, 15);
            LocalDate maturity = LocalDate.of(2024, 8, 15);

            // When
            List<FixedDepositCalculator.QuarterlyInterest> quarters = 
                calculator.calculateQuarterlyBreakdown(principal, rate, start, maturity);

            // Then
            assertThat(quarters).isNotEmpty();
            
            // First quarter should start from May 15, not April 1
            var firstQuarter = quarters.get(0);
            assertThat(firstQuarter.getPeriodStart()).isEqualTo(LocalDate.of(2024, 5, 15));
        }

        @Test
        @DisplayName("should handle FD spanning multiple financial years")
        void shouldHandleFDSpanningMultipleYears() {
            // Given: 2 year FD
            Money principal = Money.inr(100000);
            InterestRate rate = InterestRate.ofPercent(7.5);
            LocalDate start = LocalDate.of(2024, 4, 1);
            LocalDate maturity = LocalDate.of(2026, 3, 31);

            // When
            List<FixedDepositCalculator.QuarterlyInterest> quarters = 
                calculator.calculateQuarterlyBreakdown(principal, rate, start, maturity);

            // Then
            assertThat(quarters).hasSize(8); // 4 quarters × 2 years
            
            // Verify we have quarters from both FY 2024 and FY 2025
            assertThat(quarters.stream().filter(q -> q.getFinancialYear() == 2024).count()).isEqualTo(4);
            assertThat(quarters.stream().filter(q -> q.getFinancialYear() == 2025).count()).isEqualTo(4);
        }

        @Test
        @DisplayName("should calculate correct days in each quarter")
        void shouldCalculateCorrectDaysInQuarter() {
            // Given: Full year FD
            Money principal = Money.inr(100000);
            InterestRate rate = InterestRate.ofPercent(7.5);
            LocalDate start = LocalDate.of(2024, 4, 1);
            LocalDate maturity = LocalDate.of(2025, 3, 31);

            // When
            List<FixedDepositCalculator.QuarterlyInterest> quarters = 
                calculator.calculateQuarterlyBreakdown(principal, rate, start, maturity);

            // Then
            // Q1 (Apr-Jun): 91 days, Q2 (Jul-Sep): 92 days, Q3 (Oct-Dec): 92 days, Q4 (Jan-Mar): 90 days (non-leap) or 91 (leap)
            assertThat(quarters.get(0).getDaysInPeriod()).isBetween(89, 92);
            assertThat(quarters.get(1).getDaysInPeriod()).isBetween(91, 93);
        }

        @Test
        @DisplayName("should provide correct financial year display")
        void shouldProvideCorrectFinancialYearDisplay() {
            // Given
            Money principal = Money.inr(100000);
            InterestRate rate = InterestRate.ofPercent(7.5);
            LocalDate start = LocalDate.of(2024, 4, 1);
            LocalDate maturity = LocalDate.of(2025, 3, 31);

            // When
            List<FixedDepositCalculator.QuarterlyInterest> quarters = 
                calculator.calculateQuarterlyBreakdown(principal, rate, start, maturity);

            // Then
            assertThat(quarters.get(0).getFinancialYearDisplay()).isEqualTo("FY 2024-25");
        }
    }

    @Nested
    @DisplayName("Current Value Calculation")
    class CurrentValueTests {

        @Test
        @DisplayName("should return principal if FD not started")
        void shouldReturnPrincipalIfNotStarted() {
            // Given: FD starting in future
            Money principal = Money.inr(100000);
            InterestRate rate = InterestRate.ofPercent(7.5);
            LocalDate futureStart = LocalDate.now().plusDays(30);

            // When
            Money currentValue = calculator.calculateCurrentValue(principal, rate, futureStart, 4);

            // Then
            assertThat(currentValue.getAmount()).isEqualByComparingTo(principal.getAmount());
        }

        @Test
        @DisplayName("should calculate accrued value for running FD")
        void shouldCalculateAccruedValueForRunningFD() {
            // Given: FD that started 6 months ago
            Money principal = Money.inr(100000);
            InterestRate rate = InterestRate.ofPercent(7.5);
            LocalDate start = LocalDate.now().minusMonths(6);

            // When
            Money currentValue = calculator.calculateCurrentValue(principal, rate, start, 4);

            // Then
            assertThat(currentValue.isGreaterThan(principal)).isTrue();
            // Should have ~3.75% interest (half of 7.5%)
            assertThat(currentValue.getAmount())
                .isCloseTo(new BigDecimal("103750"), within(new BigDecimal("500.00")));
        }
    }

    @Nested
    @DisplayName("Edge Cases")
    class EdgeCaseTests {

        @Test
        @DisplayName("should handle very short duration (1 day)")
        void shouldHandleVeryShortDuration() {
            // Given
            Money principal = Money.inr(100000);
            InterestRate rate = InterestRate.ofPercent(7.5);
            LocalDate start = LocalDate.of(2024, 1, 1);
            LocalDate maturity = LocalDate.of(2024, 1, 2); // 1 day

            // When
            Money result = calculator.calculateMaturityAmount(principal, rate, start, maturity, 4);

            // Then: Very small interest
            assertThat(result.getAmount())
                .isCloseTo(principal.getAmount(), within(new BigDecimal("100.00")));
        }

        @Test
        @DisplayName("should handle very high interest rate")
        void shouldHandleHighInterestRate() {
            // Given
            Money principal = Money.inr(100000);
            InterestRate rate = InterestRate.ofPercent(25.0); // High rate
            LocalDate start = LocalDate.of(2024, 1, 1);
            LocalDate maturity = LocalDate.of(2025, 1, 1);

            // When
            Money result = calculator.calculateMaturityAmount(principal, rate, start, maturity, 4);

            // Then: ~27% return with 25% rate and quarterly compounding
            assertThat(result.getAmount())
                .isCloseTo(new BigDecimal("127500"), within(new BigDecimal("100.00")));
        }

        @Test
        @DisplayName("should handle very low interest rate")
        void shouldHandleLowInterestRate() {
            // Given
            Money principal = Money.inr(100000);
            InterestRate rate = InterestRate.ofPercent(0.5); // Very low
            LocalDate start = LocalDate.of(2024, 1, 1);
            LocalDate maturity = LocalDate.of(2025, 1, 1);

            // When
            Money result = calculator.calculateMaturityAmount(principal, rate, start, maturity, 4);

            // Then
            assertThat(result.getAmount())
                .isCloseTo(new BigDecimal("100501"), within(new BigDecimal("10.00")));
        }

        @Test
        @DisplayName("should handle leap year correctly")
        void shouldHandleLeapYear() {
            // Given: FD spanning leap year February
            Money principal = Money.inr(100000);
            InterestRate rate = InterestRate.ofPercent(7.5);
            LocalDate start = LocalDate.of(2024, 1, 1); // 2024 is leap year
            LocalDate maturity = LocalDate.of(2024, 3, 1);

            // When
            Money result = calculator.calculateMaturityAmount(principal, rate, start, maturity, 4);

            // Then: Should complete without error and give reasonable result
            assertThat(result.isGreaterThan(principal)).isTrue();
        }
    }
}

