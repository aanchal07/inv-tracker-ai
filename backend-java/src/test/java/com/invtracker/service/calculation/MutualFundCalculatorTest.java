package com.invtracker.service.calculation;

import com.invtracker.domain.valueobject.Money;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.*;

/**
 * Tests for MutualFundCalculator.
 */
@DisplayName("MutualFundCalculator")
class MutualFundCalculatorTest {

    private MutualFundCalculator calculator;

    @BeforeEach
    void setUp() {
        calculator = new MutualFundCalculator();
    }

    @Nested
    @DisplayName("Value Calculation")
    class ValueCalculationTests {

        @Test
        @DisplayName("should calculate fund value correctly")
        void shouldCalculateFundValueCorrectly() {
            // Given
            BigDecimal units = new BigDecimal("100.5");
            BigDecimal nav = new BigDecimal("45.75");

            // When
            Money value = calculator.calculateValue(units, nav);

            // Then: 100.5 × 45.75 = 4597.875
            assertThat(value.getAmount())
                .isEqualByComparingTo(new BigDecimal("4597.8750"));
            assertThat(value.getCurrency()).isEqualTo("INR");
        }

        @Test
        @DisplayName("should handle fractional units with precision")
        void shouldHandleFractionalUnitsWithPrecision() {
            // Given: Typical MF units with many decimal places
            BigDecimal units = new BigDecimal("1234.567890");
            BigDecimal nav = new BigDecimal("123.4567");

            // When
            Money value = calculator.calculateValue(units, nav);

            // Then
            assertThat(value.getAmount())
                .isCloseTo(new BigDecimal("152415.68"), within(new BigDecimal("0.10")));
        }

        @Test
        @DisplayName("should return zero for zero units")
        void shouldReturnZeroForZeroUnits() {
            Money value = calculator.calculateValue(BigDecimal.ZERO, new BigDecimal("50"));
            assertThat(value.isZero()).isTrue();
        }
    }

    @Nested
    @DisplayName("Units Calculation")
    class UnitsCalculationTests {

        @Test
        @DisplayName("should calculate units from investment amount")
        void shouldCalculateUnitsFromInvestmentAmount() {
            // Given: Invest ₹10,000 at NAV 50
            Money investment = Money.inr(10000);
            BigDecimal nav = new BigDecimal("50");

            // When
            BigDecimal units = calculator.calculateUnits(investment, nav);

            // Then: 10000 / 50 = 200 units
            assertThat(units).isEqualByComparingTo(new BigDecimal("200"));
        }

        @Test
        @DisplayName("should calculate fractional units")
        void shouldCalculateFractionalUnits() {
            // Given
            Money investment = Money.inr(10000);
            BigDecimal nav = new BigDecimal("45.75");

            // When
            BigDecimal units = calculator.calculateUnits(investment, nav);

            // Then: 10000 / 45.75 ≈ 218.579
            assertThat(units)
                .isCloseTo(new BigDecimal("218.579"), within(new BigDecimal("0.001")));
        }
    }

    @Nested
    @DisplayName("Gain/Loss Calculation")
    class GainLossTests {

        @Test
        @DisplayName("should calculate profit correctly")
        void shouldCalculateProfitCorrectly() {
            // Given: Bought at NAV 40, now NAV 50
            BigDecimal units = new BigDecimal("100");
            BigDecimal currentNav = new BigDecimal("50");
            BigDecimal purchaseNav = new BigDecimal("40");

            // When
            MutualFundCalculator.MutualFundGainLoss result = 
                calculator.calculateGainLoss(units, currentNav, purchaseNav);

            // Then
            assertThat(result.isProfit()).isTrue();
            
            // Current value: 100 × 50 = 5000
            assertThat(result.getCurrentValue().getAmount())
                .isEqualByComparingTo(new BigDecimal("5000"));
            
            // Purchase value: 100 × 40 = 4000
            assertThat(result.getPurchaseValue().getAmount())
                .isEqualByComparingTo(new BigDecimal("4000"));
            
            // Gain: 1000 (25%)
            assertThat(result.getGainLoss().getAmount())
                .isEqualByComparingTo(new BigDecimal("1000"));
            assertThat(result.getPercentReturn())
                .isEqualByComparingTo(new BigDecimal("25.00"));
        }

        @Test
        @DisplayName("should calculate loss correctly")
        void shouldCalculateLossCorrectly() {
            // Given: Bought at NAV 50, now NAV 40
            BigDecimal units = new BigDecimal("100");
            BigDecimal currentNav = new BigDecimal("40");
            BigDecimal purchaseNav = new BigDecimal("50");

            // When
            MutualFundCalculator.MutualFundGainLoss result = 
                calculator.calculateGainLoss(units, currentNav, purchaseNav);

            // Then
            assertThat(result.isProfit()).isFalse();
            assertThat(result.getGainLoss().isNegative()).isTrue();
            
            // Loss: -1000 (-20%)
            assertThat(result.getGainLoss().getAmount())
                .isEqualByComparingTo(new BigDecimal("-1000"));
            assertThat(result.getPercentReturn())
                .isEqualByComparingTo(new BigDecimal("-20.00"));
        }
    }

    @Nested
    @DisplayName("Average NAV Calculation")
    class AverageNavTests {

        @Test
        @DisplayName("should calculate average NAV correctly")
        void shouldCalculateAverageNavCorrectly() {
            // Given: Multiple purchases
            // Purchase 1: ₹10,000 at NAV 40 = 250 units
            // Purchase 2: ₹10,000 at NAV 50 = 200 units
            // Total: ₹20,000 for 450 units
            Money totalInvestment = Money.inr(20000);
            BigDecimal totalUnits = new BigDecimal("450");

            // When
            BigDecimal averageNav = calculator.calculateAverageNav(totalInvestment, totalUnits);

            // Then: 20000 / 450 ≈ 44.44
            assertThat(averageNav)
                .isCloseTo(new BigDecimal("44.44"), within(new BigDecimal("0.01")));
        }
    }

    @Nested
    @DisplayName("SIP Projection")
    class SipProjectionTests {

        @Test
        @DisplayName("should calculate SIP returns for 1 year at 12%")
        void shouldCalculateSipReturnsForOneYear() {
            // Given
            Money monthlyInvestment = Money.inr(10000);
            BigDecimal expectedReturn = new BigDecimal("0.12"); // 12% annual
            int months = 12;

            // When
            MutualFundCalculator.SipProjection result = 
                calculator.calculateSipReturns(monthlyInvestment, expectedReturn, months);

            // Then
            // Total investment: 10000 × 12 = 120,000
            assertThat(result.getTotalInvestment().getAmount())
                .isEqualByComparingTo(new BigDecimal("120000"));
            
            // Maturity value should be higher than total investment
            assertThat(result.getMaturityValue().isGreaterThan(result.getTotalInvestment()))
                .isTrue();
            
            // With 12% annual return, expect roughly 6-8% absolute return for 1 year SIP
            assertThat(result.getAbsoluteReturn())
                .isBetween(new BigDecimal("5"), new BigDecimal("10"));
        }

        @Test
        @DisplayName("should calculate SIP returns for 5 years at 15%")
        void shouldCalculateSipReturnsForFiveYears() {
            // Given
            Money monthlyInvestment = Money.inr(10000);
            BigDecimal expectedReturn = new BigDecimal("0.15"); // 15% annual
            int months = 60;

            // When
            MutualFundCalculator.SipProjection result = 
                calculator.calculateSipReturns(monthlyInvestment, expectedReturn, months);

            // Then
            // Total investment: 10000 × 60 = 600,000
            assertThat(result.getTotalInvestment().getAmount())
                .isEqualByComparingTo(new BigDecimal("600000"));
            
            // At 15% for 5 years SIP, expect significant growth
            // FV ≈ ₹8,90,000 (approximately)
            assertThat(result.getMaturityValue().getAmount())
                .isBetween(new BigDecimal("850000"), new BigDecimal("950000"));
            
            assertThat(result.getDurationMonths()).isEqualTo(60);
            assertThat(result.getExpectedAnnualReturn())
                .isEqualByComparingTo(new BigDecimal("15"));
        }

        @Test
        @DisplayName("should return zero returns for zero expected return")
        void shouldReturnZeroReturnsForZeroExpectedReturn() {
            // Given
            Money monthlyInvestment = Money.inr(10000);
            BigDecimal expectedReturn = BigDecimal.ZERO;
            int months = 12;

            // When
            MutualFundCalculator.SipProjection result = 
                calculator.calculateSipReturns(monthlyInvestment, expectedReturn, months);

            // Then: Maturity value equals total investment
            assertThat(result.getMaturityValue().getAmount())
                .isCloseTo(result.getTotalInvestment().getAmount(), within(new BigDecimal("1")));
        }
    }

    @Nested
    @DisplayName("Validation")
    class ValidationTests {

        @Test
        @DisplayName("should reject null units")
        void shouldRejectNullUnits() {
            assertThatThrownBy(() -> calculator.calculateValue(
                null,
                new BigDecimal("50")
            )).isInstanceOf(NullPointerException.class);
        }

        @Test
        @DisplayName("should reject negative units")
        void shouldRejectNegativeUnits() {
            assertThatThrownBy(() -> calculator.calculateValue(
                new BigDecimal("-10"),
                new BigDecimal("50")
            )).isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Units cannot be negative");
        }

        @Test
        @DisplayName("should reject zero NAV for units calculation")
        void shouldRejectZeroNavForUnitsCalculation() {
            assertThatThrownBy(() -> calculator.calculateUnits(
                Money.inr(10000),
                BigDecimal.ZERO
            )).isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("NAV must be positive");
        }

        @Test
        @DisplayName("should reject invalid months for SIP")
        void shouldRejectInvalidMonthsForSip() {
            assertThatThrownBy(() -> calculator.calculateSipReturns(
                Money.inr(10000),
                new BigDecimal("0.12"),
                0
            )).isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Number of months must be positive");
        }
    }
}

