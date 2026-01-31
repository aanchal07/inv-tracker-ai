# Value Objects

This package contains immutable value objects used throughout the application.

## Overview

Value objects are immutable objects that represent values rather than entities.
They don't have identity - two value objects with the same values are equal.

## Classes

### Money

Type-safe wrapper for monetary amounts using `BigDecimal`.

**Features:**
- Immutable - all operations return new instances
- Currency-aware - prevents mixing currencies
- Precise - uses BigDecimal, not floating point
- Factory methods for common currencies (INR, USD)

**Usage:**
```java
// Create money
Money price = Money.inr(1000);
Money tax = Money.inr(180);

// Arithmetic (always returns new instance)
Money total = price.add(tax);           // INR 1180
Money doubled = price.multiply(2);       // INR 2000

// Comparison
if (total.isGreaterThan(price)) { ... }

// Currency conversion
Money usdPrice = Money.usd(100);
Money inrPrice = usdPrice.convertTo("INR", BigDecimal.valueOf(83.5));

// Formatting
String formatted = price.formatInr();    // "₹1,000.00"
```

### InterestRate

Type-safe wrapper for interest rates.

**Features:**
- Stores rate as percentage internally
- Provides both percentage and decimal accessors
- Validates rate is between 0% and 100%
- Calculates per-period rates

**Usage:**
```java
// Create from percentage
InterestRate rate = InterestRate.ofPercent(7.5);

// Get as decimal for calculations
BigDecimal decimal = rate.asDecimal();           // 0.075

// Get quarterly rate
BigDecimal quarterly = rate.asDecimalPerPeriod(4);  // 0.01875

// Formatting
String formatted = rate.toString();              // "7.50%"
```

## Design Principles

1. **Immutability**: Value objects never change after creation
2. **Validation on Creation**: Invalid values throw exceptions immediately
3. **Type Safety**: Prevents mixing currencies or using raw primitives
4. **Self-Documenting**: Methods express intent (e.g., `asDecimal()` vs `asPercent()`)

