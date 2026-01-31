# Financial Calculators

This package contains type-safe financial calculators for investment value computations.

## Classes

### FixedDepositCalculator

Calculates FD maturity amounts using compound interest formula.

**Features:**
- Maturity amount calculation
- Current accrued value
- Quarterly interest breakdown (for tax planning)
- TDS calculation
- Net maturity after TDS

**Formula:** A = P(1 + r/n)^(nt)

```java
// Example: 1 year FD at 7.5% quarterly compounding
Money maturity = calculator.calculateMaturityAmount(
    Money.inr(100000),
    InterestRate.ofPercent(7.5),
    LocalDate.of(2024, 1, 1),
    LocalDate.of(2025, 1, 1),
    4  // quarterly
);
// Result: ₹107,718.59
```

### StockValueCalculator

Calculates stock values with USD to INR conversion.

**Formula:** Value INR = Quantity × Unit Price (USD) × Exchange Rate

```java
// Example: 10 shares of AAPL at $150, rate 83.50
Money value = calculator.calculateValueInr(
    new BigDecimal("10"),
    new BigDecimal("150"),
    new BigDecimal("83.50")
);
// Result: ₹1,25,250
```

### MutualFundCalculator

Calculates mutual fund values from units and NAV.

**Formula:** Value = Units × NAV

```java
// Example: 100 units at NAV ₹50
Money value = calculator.calculateValue(
    new BigDecimal("100"),
    new BigDecimal("50")
);
// Result: ₹5,000
```

## Test Coverage

All calculators have comprehensive test coverage including:
- Normal cases
- Edge cases (zero values, fractional numbers)
- Validation (null inputs, negative values)
- Real-world scenarios (leap years, large amounts)

Run tests: `mvn test -Dtest=*CalculatorTest`

## Design Principles

1. **BigDecimal**: All monetary calculations use BigDecimal for precision
2. **Immutability**: All Money and InterestRate objects are immutable
3. **Validation**: All inputs are validated with clear error messages
4. **Result Objects**: Complex calculations return structured result objects

