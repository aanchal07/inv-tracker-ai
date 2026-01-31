# Domain Model Layer

This package contains JPA entities representing the core domain model.

## Entity Overview

### Core Entities

| Entity | Table | Description |
|--------|-------|-------------|
| `Asset` | `assets` | Master registry for all investment assets |
| `ValueSnapshot` | `value_snapshots` | Point-in-time value recordings (append-only) |
| `CashFlow` | `cash_flows` | Money in/out for XIRR calculation |
| `AppConfig` | `app_config` | Application settings |

### Asset Detail Tables (One-to-One with Asset)

| Entity | Table | For Asset Type |
|--------|-------|----------------|
| `StockDetails` | `stock_details` | STOCK |
| `MutualFundDetails` | `mutual_fund_details` | MUTUAL_FUND |
| `FixedDepositDetails` | `fixed_deposit_details` | FIXED_DEPOSIT |
| `BankAccountDetails` | `bank_account_details` | BANK_ACCOUNT |

### Enums

| Enum | Values |
|------|--------|
| `AssetType` | STOCK, MUTUAL_FUND, FIXED_DEPOSIT, BANK_ACCOUNT |
| `AssetStatus` | ACTIVE, CLOSED, DELETED |

## Entity Relationships

```
Asset (1) -------- (1) StockDetails
      |----------- (1) MutualFundDetails  
      |----------- (1) FixedDepositDetails
      |----------- (1) BankAccountDetails
      |
      |----------- (*) ValueSnapshot
      |----------- (*) CashFlow
```

## Value Calculation by Asset Type

| Asset Type | Formula | Raw Inputs in ValueSnapshot |
|------------|---------|----------------------------|
| BANK_ACCOUNT | `balance` | `balance` |
| STOCK | `quantity × unit_price_usd × exchange_rate` | `quantity`, `unitPriceUsd`, `exchangeRate` |
| MUTUAL_FUND | `units × nav_inr` | `units`, `navInr` |
| FIXED_DEPOSIT | Compound interest formula | `fdCurrentValue` (pre-calculated) |

## Design Decisions

1. **Separate Detail Tables**: Each asset type has its own detail table for flexibility and type safety.

2. **Immutable Snapshots**: ValueSnapshot records cannot be updated (enforced by DB trigger).

3. **Computed value_inr**: The INR value is computed from raw inputs to prevent inconsistency.

4. **UUID Primary Keys**: Used for distributed systems compatibility.

5. **Soft Delete**: Assets use status=DELETED rather than hard delete.

