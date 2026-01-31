package com.invtracker.service.calculation;

import com.invtracker.domain.valueobject.Money;
import com.invtracker.service.calculation.XirrCalculator.CashFlowEntry;
import com.invtracker.service.calculation.XirrCalculator.XirrResult;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.*;

/**
 * Tests for XirrCalculator.
 * 
 * Test values are verified against Excel XIRR function.
 */
@DisplayName("XirrCalculator")
class XirrCalculatorTest {

    private XirrCalculator calculator;

    @BeforeEach
    void setUp() {
        calculator = new XirrCalculator();
    }

    @Nested
    @DisplayName("Basic XIRR Calculation")
    class BasicXirrTests {

        @Test
        @DisplayName("should calculate XIRR for simple investment and return")
        void shouldCalculateSimpleXirr() {
            // Given: Invest 10,000, get back 11,000 after 1 year
            List<CashFlowEntry> cashFlows = List.of(
                new CashFlowEntry(LocalDate.of(2023, 1, 1), -10000),  // Investment
                new CashFlowEntry(LocalDate.of(2024, 1, 1), 11000)    // Return
            );

            // When
            XirrResult result = calculator.calculate(cashFlows);

            // Then: ~10% return
            assertThat(result.getXirrPercentage())
                .isCloseTo(new BigDecimal("10.00"), within(new BigDecimal("1.00")));
            assertThat(result.isConverged()).isTrue();
        }

        @Test
        @DisplayName("should calculate XIRR for doubling investment in 5 years")
        void shouldCalculateDoublingXirr() {
            // Given: Invest 100,000, get back 200,000 after 5 years
            // Rule of 72: Rate ≈ 72/5 = 14.4%
            List<CashFlowEntry> cashFlows = List.of(
                new CashFlowEntry(LocalDate.of(2020, 1, 1), -100000),
                new CashFlowEntry(LocalDate.of(2025, 1, 1), 200000)
            );

            // When
            XirrResult result = calculator.calculate(cashFlows);

            // Then: ~14.87% (compound) which is close to rule of 72 estimate
            assertThat(result.getXirrPercentage())
                .isCloseTo(new BigDecimal("14.87"), within(new BigDecimal("1.00")));
        }

        @Test
        @DisplayName("should calculate XIRR for SIP-like investments")
        void shouldCalculateSipXirr() {
            // Given: Monthly investments of 10,000 for 12 months
            List<CashFlowEntry> cashFlows = new ArrayList<>();
            LocalDate startDate = LocalDate.of(2023, 1, 1);
            
            // 12 monthly investments
            for (int i = 0; i < 12; i++) {
                cashFlows.add(new CashFlowEntry(startDate.plusMonths(i), -10000));
            }
            
            // Final value after 1 year: 135,000 (decent returns)
            cashFlows.add(new CashFlowEntry(LocalDate.of(2024, 1, 1), 135000));

            // When
            XirrResult result = calculator.calculate(cashFlows);

            // Then: Should show positive returns
            assertThat(result.isPositiveReturns()).isTrue();
            assertThat(result.getXirrPercentage())
                .isBetween(new BigDecimal("10"), new BigDecimal("25"));
        }

        @Test
        @DisplayName("should calculate negative XIRR for loss")
        void shouldCalculateNegativeXirr() {
            // Given: Invest 10,000, get back only 8,000 after 1 year
            List<CashFlowEntry> cashFlows = List.of(
                new CashFlowEntry(LocalDate.of(2023, 1, 1), -10000),
                new CashFlowEntry(LocalDate.of(2024, 1, 1), 8000)
            );

            // When
            XirrResult result = calculator.calculate(cashFlows);

            // Then: ~-20% return
            assertThat(result.getXirrPercentage())
                .isCloseTo(new BigDecimal("-20.00"), within(new BigDecimal("1.00")));
            assertThat(result.isPositiveReturns()).isFalse();
        }
    }

    @Nested
    @DisplayName("Complex Scenarios")
    class ComplexScenarioTests {

        @Test
        @DisplayName("should handle multiple investments and partial withdrawals")
        void shouldHandleMultipleInvestmentsAndWithdrawals() {
            // Given: Complex cash flow pattern
            List<CashFlowEntry> cashFlows = List.of(
                new CashFlowEntry(LocalDate.of(2022, 1, 1), -50000),   // Initial investment
                new CashFlowEntry(LocalDate.of(2022, 6, 1), -30000),   // Additional investment
                new CashFlowEntry(LocalDate.of(2023, 1, 1), 20000),    // Partial withdrawal
                new CashFlowEntry(LocalDate.of(2023, 6, 1), -20000),   // Re-invest
                new CashFlowEntry(LocalDate.of(2024, 1, 1), 100000)    // Final value
            );

            // When
            XirrResult result = calculator.calculate(cashFlows);

            // Then
            assertThat(result.isConverged()).isTrue();
            assertThat(result.getTotalInvested().getAmount())
                .isEqualByComparingTo(new BigDecimal("100000"));  // 50k + 30k + 20k
        }

        @Test
        @DisplayName("should handle very short investment period")
        void shouldHandleShortPeriod() {
            // Given: 1 month investment
            List<CashFlowEntry> cashFlows = List.of(
                new CashFlowEntry(LocalDate.of(2024, 1, 1), -10000),
                new CashFlowEntry(LocalDate.of(2024, 2, 1), 10100)  // 1% gain in 1 month
            );

            // When
            XirrResult result = calculator.calculate(cashFlows);

            // Then: Annualized should be ~12%+
            assertThat(result.getXirrPercentage())
                .isGreaterThan(new BigDecimal("10"));
        }

        @Test
        @DisplayName("should handle very long investment period")
        void shouldHandleLongPeriod() {
            // Given: 10 year investment
            List<CashFlowEntry> cashFlows = List.of(
                new CashFlowEntry(LocalDate.of(2014, 1, 1), -100000),
                new CashFlowEntry(LocalDate.of(2024, 1, 1), 300000)  // Tripled in 10 years
            );

            // When
            XirrResult result = calculator.calculate(cashFlows);

            // Then: ~11.6% CAGR
            assertThat(result.getXirrPercentage())
                .isCloseTo(new BigDecimal("11.6"), within(new BigDecimal("1.0")));
            assertThat(result.getDurationYears())
                .isCloseTo(new BigDecimal("10"), within(new BigDecimal("0.1")));
        }
    }

    @Nested
    @DisplayName("Portfolio XIRR Calculation")
    class PortfolioXirrTests {

        @Test
        @DisplayName("should calculate portfolio XIRR with current value")
        void shouldCalculatePortfolioXirr() {
            // Given: Investments over time
            List<CashFlowEntry> investments = List.of(
                new CashFlowEntry(LocalDate.of(2023, 1, 1), new BigDecimal("100000")),
                new CashFlowEntry(LocalDate.of(2023, 6, 1), new BigDecimal("50000"))
            );
            Money currentValue = Money.inr(175000);

            // When
            XirrResult result = calculator.calculatePortfolioXirr(investments, currentValue);

            // Then
            assertThat(result.isPositiveReturns()).isTrue();
            assertThat(result.getCurrentValue().getAmount())
                .isEqualByComparingTo(new BigDecimal("175000"));
        }
    }

    @Nested
    @DisplayName("Result Object")
    class ResultObjectTests {

        @Test
        @DisplayName("should format XIRR correctly")
        void shouldFormatXirrCorrectly() {
            List<CashFlowEntry> cashFlows = List.of(
                new CashFlowEntry(LocalDate.of(2023, 1, 1), -10000),
                new CashFlowEntry(LocalDate.of(2024, 1, 1), 11500)
            );

            XirrResult result = calculator.calculate(cashFlows);

            String formatted = result.formatXirr();
            assertThat(formatted).contains("%");
            assertThat(formatted).contains("p.a.");
        }

        @Test
        @DisplayName("should calculate absolute return")
        void shouldCalculateAbsoluteReturn() {
            // Given: 50% gain
            List<CashFlowEntry> cashFlows = List.of(
                new CashFlowEntry(LocalDate.of(2023, 1, 1), -10000),
                new CashFlowEntry(LocalDate.of(2024, 1, 1), 15000)
            );

            XirrResult result = calculator.calculate(cashFlows);

            // Absolute return: (15000-10000)/10000 = 50%
            assertThat(result.getAbsoluteReturn())
                .isCloseTo(new BigDecimal("50"), within(new BigDecimal("1")));
        }
    }

    @Nested
    @DisplayName("Validation")
    class ValidationTests {

        @Test
        @DisplayName("should reject null cash flows")
        void shouldRejectNullCashFlows() {
            List<CashFlowEntry> nullList = null;
            assertThatThrownBy(() -> calculator.calculate(nullList))
                .isInstanceOf(IllegalArgumentException.class);
        }

        @Test
        @DisplayName("should reject single cash flow")
        void shouldRejectSingleCashFlow() {
            List<CashFlowEntry> cashFlows = List.of(
                new CashFlowEntry(LocalDate.of(2023, 1, 1), -10000)
            );

            assertThatThrownBy(() -> calculator.calculate(cashFlows))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("At least 2 cash flows");
        }

        @Test
        @DisplayName("should reject all positive cash flows")
        void shouldRejectAllPositiveCashFlows() {
            List<CashFlowEntry> cashFlows = List.of(
                new CashFlowEntry(LocalDate.of(2023, 1, 1), 10000),
                new CashFlowEntry(LocalDate.of(2024, 1, 1), 15000)
            );

            assertThatThrownBy(() -> calculator.calculate(cashFlows))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("positive and one negative");
        }

        @Test
        @DisplayName("should reject all negative cash flows")
        void shouldRejectAllNegativeCashFlows() {
            List<CashFlowEntry> cashFlows = List.of(
                new CashFlowEntry(LocalDate.of(2023, 1, 1), -10000),
                new CashFlowEntry(LocalDate.of(2024, 1, 1), -15000)
            );

            assertThatThrownBy(() -> calculator.calculate(cashFlows))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("positive and one negative");
        }
    }

    @Nested
    @DisplayName("Edge Cases")
    class EdgeCaseTests {

        @Test
        @DisplayName("should handle zero return")
        void shouldHandleZeroReturn() {
            // Same amount in and out
            List<CashFlowEntry> cashFlows = List.of(
                new CashFlowEntry(LocalDate.of(2023, 1, 1), -10000),
                new CashFlowEntry(LocalDate.of(2024, 1, 1), 10000)
            );

            XirrResult result = calculator.calculate(cashFlows);

            assertThat(result.getXirrPercentage())
                .isCloseTo(BigDecimal.ZERO, within(new BigDecimal("0.5")));
        }

        @Test
        @DisplayName("should handle high returns")
        void shouldHandleHighReturns() {
            // 5x return in 1 year (400%)
            List<CashFlowEntry> cashFlows = List.of(
                new CashFlowEntry(LocalDate.of(2023, 1, 1), -10000),
                new CashFlowEntry(LocalDate.of(2024, 1, 1), 50000)
            );

            XirrResult result = calculator.calculate(cashFlows);

            assertThat(result.getXirrPercentage())
                .isCloseTo(new BigDecimal("400"), within(new BigDecimal("5")));
        }

        @Test
        @DisplayName("should handle small amounts")
        void shouldHandleSmallAmounts() {
            List<CashFlowEntry> cashFlows = List.of(
                new CashFlowEntry(LocalDate.of(2023, 1, 1), -100),
                new CashFlowEntry(LocalDate.of(2024, 1, 1), 110)
            );

            XirrResult result = calculator.calculate(cashFlows);

            assertThat(result.isConverged()).isTrue();
            assertThat(result.getXirrPercentage())
                .isCloseTo(new BigDecimal("10"), within(new BigDecimal("1")));
        }

        @Test
        @DisplayName("should handle large amounts")
        void shouldHandleLargeAmounts() {
            // 10 crore investment
            List<CashFlowEntry> cashFlows = List.of(
                new CashFlowEntry(LocalDate.of(2023, 1, 1), new BigDecimal("-100000000")),
                new CashFlowEntry(LocalDate.of(2024, 1, 1), new BigDecimal("112000000"))
            );

            XirrResult result = calculator.calculate(cashFlows);

            assertThat(result.isConverged()).isTrue();
            assertThat(result.getXirrPercentage())
                .isCloseTo(new BigDecimal("12"), within(new BigDecimal("1")));
        }
    }
}

