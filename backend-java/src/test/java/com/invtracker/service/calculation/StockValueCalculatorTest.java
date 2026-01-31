package com.invtracker.service.calculation;

import com.invtracker.domain.valueobject.Money;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.*;

/**
 * Tests for StockValueCalculator.
 */
@DisplayName("StockValueCalculator")
class StockValueCalculatorTest {

    private StockValueCalculator calculator;

    @BeforeEach
    void setUp() {
        calculator = new StockValueCalculator();
    }

    @Nested
    @DisplayName("Value Calculation")
    class ValueCalculationTests {

        @Test
        @DisplayName("should calculate stock value in INR correctly")
        void shouldCalculateStockValueInInr() {
            // Given
            BigDecimal quantity = new BigDecimal("10");
            BigDecimal priceUsd = new BigDecimal("150.00");  // $150 per share
            BigDecimal exchangeRate = new BigDecimal("83.50"); // 1 USD = 83.50 INR

            // When
            Money value = calculator.calculateValueInr(quantity, priceUsd, exchangeRate);

            // Then: 10 × 150 × 83.50 = 125,250
            assertThat(value.getAmount())
                .isEqualByComparingTo(new BigDecimal("125250"));
            assertThat(value.getCurrency()).isEqualTo("INR");
        }

        @Test
        @DisplayName("should handle fractional shares")
        void shouldHandleFractionalShares() {
            // Given
            BigDecimal quantity = new BigDecimal("5.5");
            BigDecimal priceUsd = new BigDecimal("100.00");
            BigDecimal exchangeRate = new BigDecimal("83.00");

            // When
            Money value = calculator.calculateValueInr(quantity, priceUsd, exchangeRate);

            // Then: 5.5 × 100 × 83 = 45,650
            assertThat(value.getAmount())
                .isEqualByComparingTo(new BigDecimal("45650"));
        }

        @Test
        @DisplayName("should return zero for zero quantity")
        void shouldReturnZeroForZeroQuantity() {
            Money value = calculator.calculateValueInr(
                BigDecimal.ZERO,
                new BigDecimal("150"),
                new BigDecimal("83")
            );
            assertThat(value.isZero()).isTrue();
        }

        @Test
        @DisplayName("should calculate USD value correctly")
        void shouldCalculateUsdValue() {
            // Given
            BigDecimal quantity = new BigDecimal("10");
            BigDecimal priceUsd = new BigDecimal("150.00");

            // When
            Money value = calculator.calculateValueUsd(quantity, priceUsd);

            // Then
            assertThat(value.getAmount()).isEqualByComparingTo(new BigDecimal("1500"));
            assertThat(value.getCurrency()).isEqualTo("USD");
        }
    }

    @Nested
    @DisplayName("Gain/Loss Calculation")
    class GainLossTests {

        @Test
        @DisplayName("should calculate profit correctly")
        void shouldCalculateProfitCorrectly() {
            // Given: Bought at $100/share, now $150/share, exchange rate same
            BigDecimal quantity = new BigDecimal("10");
            BigDecimal currentPriceUsd = new BigDecimal("150.00");
            BigDecimal purchasePriceUsd = new BigDecimal("100.00");
            BigDecimal exchangeRate = new BigDecimal("83.50");

            // When
            StockValueCalculator.StockGainLoss result = calculator.calculateGainLoss(
                quantity, currentPriceUsd, purchasePriceUsd, exchangeRate, exchangeRate
            );

            // Then
            assertThat(result.isProfit()).isTrue();
            
            // Profit in USD: (150-100) × 10 = $500
            assertThat(result.getGainLossUsd().getAmount())
                .isEqualByComparingTo(new BigDecimal("500"));
            
            // Profit in INR: 500 × 83.50 = ₹41,750
            assertThat(result.getGainLossInr().getAmount())
                .isEqualByComparingTo(new BigDecimal("41750"));
            
            // Percent return: 50%
            assertThat(result.getPercentReturnUsd())
                .isEqualByComparingTo(new BigDecimal("50.00"));
        }

        @Test
        @DisplayName("should calculate loss correctly")
        void shouldCalculateLossCorrectly() {
            // Given: Bought at $150/share, now $100/share
            BigDecimal quantity = new BigDecimal("10");
            BigDecimal currentPriceUsd = new BigDecimal("100.00");
            BigDecimal purchasePriceUsd = new BigDecimal("150.00");
            BigDecimal exchangeRate = new BigDecimal("83.50");

            // When
            StockValueCalculator.StockGainLoss result = calculator.calculateGainLoss(
                quantity, currentPriceUsd, purchasePriceUsd, exchangeRate, exchangeRate
            );

            // Then
            assertThat(result.isProfit()).isFalse();
            assertThat(result.getGainLossUsd().isNegative()).isTrue();
            
            // Loss: -$500, -33.33%
            assertThat(result.getGainLossUsd().getAmount())
                .isEqualByComparingTo(new BigDecimal("-500"));
            assertThat(result.getPercentReturnUsd())
                .isCloseTo(new BigDecimal("-33.33"), within(new BigDecimal("0.01")));
        }

        @Test
        @DisplayName("should account for exchange rate changes")
        void shouldAccountForExchangeRateChanges() {
            // Given: Same stock price, but rupee depreciated
            BigDecimal quantity = new BigDecimal("10");
            BigDecimal priceUsd = new BigDecimal("100.00");
            BigDecimal purchaseExchangeRate = new BigDecimal("75.00");  // Bought when 1 USD = 75 INR
            BigDecimal currentExchangeRate = new BigDecimal("85.00");   // Now 1 USD = 85 INR

            // When
            StockValueCalculator.StockGainLoss result = calculator.calculateGainLoss(
                quantity, priceUsd, priceUsd, currentExchangeRate, purchaseExchangeRate
            );

            // Then: USD return is 0%, but INR return is positive due to depreciation
            assertThat(result.getPercentReturnUsd())
                .isEqualByComparingTo(BigDecimal.ZERO);
            assertThat(result.getPercentReturnInr())
                .isCloseTo(new BigDecimal("13.33"), within(new BigDecimal("0.01")));
            
            // Purchase: 10 × 100 × 75 = 75,000 INR
            // Current: 10 × 100 × 85 = 85,000 INR
            // Gain: 10,000 INR
            assertThat(result.getGainLossInr().getAmount())
                .isEqualByComparingTo(new BigDecimal("10000"));
        }
    }

    @Nested
    @DisplayName("Utility Calculations")
    class UtilityTests {

        @Test
        @DisplayName("should calculate implied exchange rate")
        void shouldCalculateImpliedExchangeRate() {
            // Given
            Money valueInr = Money.inr(83500);
            Money valueUsd = Money.usd(1000);

            // When
            BigDecimal exchangeRate = calculator.calculateImpliedExchangeRate(valueInr, valueUsd);

            // Then
            assertThat(exchangeRate).isEqualByComparingTo(new BigDecimal("83.5"));
        }

        @Test
        @DisplayName("should calculate affordable quantity")
        void shouldCalculateAffordableQuantity() {
            // Given: ₹100,000 budget, stock at $150, exchange rate 83.50
            Money budget = Money.inr(100000);
            BigDecimal pricePerShare = new BigDecimal("150");
            BigDecimal exchangeRate = new BigDecimal("83.50");

            // When
            BigDecimal affordableQty = calculator.calculateAffordableQuantity(
                budget, pricePerShare, exchangeRate
            );

            // Then: 100000 / (150 × 83.50) = 7.98...
            assertThat(affordableQty)
                .isCloseTo(new BigDecimal("7.98"), within(new BigDecimal("0.01")));
        }
    }

    @Nested
    @DisplayName("Validation")
    class ValidationTests {

        @Test
        @DisplayName("should reject null quantity")
        void shouldRejectNullQuantity() {
            assertThatThrownBy(() -> calculator.calculateValueInr(
                null,
                new BigDecimal("100"),
                new BigDecimal("83")
            )).isInstanceOf(NullPointerException.class);
        }

        @Test
        @DisplayName("should reject negative quantity")
        void shouldRejectNegativeQuantity() {
            assertThatThrownBy(() -> calculator.calculateValueInr(
                new BigDecimal("-5"),
                new BigDecimal("100"),
                new BigDecimal("83")
            )).isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Quantity cannot be negative");
        }

        @Test
        @DisplayName("should reject zero exchange rate")
        void shouldRejectZeroExchangeRate() {
            assertThatThrownBy(() -> calculator.calculateValueInr(
                new BigDecimal("10"),
                new BigDecimal("100"),
                BigDecimal.ZERO
            )).isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Exchange rate must be positive");
        }
    }
}

