# Portfolio Services

This package contains business logic services for portfolio management.

## Services

### AssetService

Manages individual assets and their value snapshots.

**Asset Operations:**
- `createStock(...)` - Create a new stock asset
- `createMutualFund(...)` - Create a new mutual fund asset
- `createFixedDeposit(...)` - Create a new FD asset
- `createBankAccount(...)` - Create a new bank account asset
- `closeAsset(UUID)` - Mark asset as closed
- `closeFixedDeposit(...)` - Close FD with maturity details
- `deleteAsset(UUID)` - Soft delete an asset

**Snapshot Operations:**
- `recordStockSnapshot(...)` - Record stock value
- `recordMutualFundSnapshot(...)` - Record MF value
- `recordBankAccountSnapshot(...)` - Record bank balance
- `recordFixedDepositSnapshot(...)` - Record FD accrued value
- `getLatestSnapshot(UUID)` - Get most recent snapshot
- `getSnapshotHistory(UUID)` - Get snapshot history

### PortfolioService

Handles portfolio-level operations.

**Summary:**
- `getPortfolioSummary()` - Total value, breakdown by type
- `getAssetDistribution()` - Allocation across assets

**History:**
- `getPortfolioHistory(startDate, endDate)` - Net worth over time

**Returns:**
- `calculatePortfolioXirr()` - Overall portfolio XIRR
- `calculateAssetXirr(UUID)` - XIRR for single asset
- `refreshInferredCashFlows()` - Regenerate cash flows

## Usage Examples

```java
// Create a new stock
Asset stock = assetService.createStock(
    "Apple Inc",
    "AAPL", 
    "NASDAQ",
    "Tech stock"
);

// Record a snapshot
assetService.recordStockSnapshot(
    stock.getId(),
    LocalDate.now(),
    BigDecimal.valueOf(10),       // quantity
    BigDecimal.valueOf(175.50),   // price USD
    BigDecimal.valueOf(83.50),    // exchange rate
    "Monthly update"
);

// Get portfolio summary
PortfolioSummary summary = portfolioService.getPortfolioSummary();
log.info("Total value: {}", summary.getTotalValue().formatInr());

// Calculate XIRR
XirrResult xirr = portfolioService.calculatePortfolioXirr();
log.info("Portfolio XIRR: {}", xirr.formatXirr());
```

## Transaction Management

All service methods are transactional:
- `@Transactional(readOnly = true)` for read operations
- `@Transactional` for write operations

This ensures data consistency and allows efficient batch operations.

