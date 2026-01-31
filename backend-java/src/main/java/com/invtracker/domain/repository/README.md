# Repository Layer

This package contains Spring Data JPA repositories for data access.

## Repositories

### AssetRepository

Data access for `Asset` entities.

**Key Methods:**
- `findAllActive()` - Get all active assets
- `findActiveByType(AssetType)` - Get active assets of a specific type
- `findAllActiveWithDetails()` - Eagerly load asset details
- `searchByName(String)` - Search assets by name

### ValueSnapshotRepository

Data access for `ValueSnapshot` entities (point-in-time value recordings).

**Key Methods:**
- `findLatestByAssetId(UUID)` - Get most recent snapshot
- `findByAssetIdAndDateRange(UUID, LocalDate, LocalDate)` - History query
- `findLatestForAllActiveAssets()` - Portfolio summary query
- `calculateTotalPortfolioValue(LocalDate)` - Aggregate value

**Note:** Snapshots are immutable. The database has a trigger that prevents updates.

### CashFlowRepository

Data access for `CashFlow` entities (for XIRR calculation).

**Key Methods:**
- `findByDateRange(LocalDate, LocalDate)` - Cash flows for XIRR
- `findAllOrderByDateAsc()` - All flows for portfolio XIRR
- `calculateTotalInvested()` - Sum of investments
- `deleteByAssetIdAndIsInferredTrue()` - Clear inferred flows

### AppConfigRepository

Data access for application configuration.

**Key Methods:**
- `findValue(String)` - Get config value by key
- `getValueOrDefault(String, String)` - With fallback
- `saveValue(String, String)` - Save config

## Query Patterns

### Native Queries

Used for PostgreSQL-specific features like `DISTINCT ON`:

```java
@Query(value = "SELECT DISTINCT ON (vs.asset_id) vs.* FROM ...", nativeQuery = true)
List<ValueSnapshot> findLatestForAllActiveAssets();
```

### JPQL Queries

Used for type-safe entity queries:

```java
@Query("SELECT a FROM Asset a WHERE a.status = 'ACTIVE'")
List<Asset> findAllActive();
```

### Derived Queries

Spring Data generates implementation from method name:

```java
List<Asset> findByAssetTypeAndStatus(AssetType type, AssetStatus status);
```

## Usage in Services

```java
@Service
@RequiredArgsConstructor
public class AssetService {
    private final AssetRepository assetRepository;
    
    public List<Asset> getActiveAssets() {
        return assetRepository.findAllActive();
    }
}
```

