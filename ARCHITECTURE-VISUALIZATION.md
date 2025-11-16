# Architecture Layers Visualization

## Current State (After Phase 2)

```
┌─────────────────────────────────────────────────────────────────┐
│                    CLIENT (Frontend/API)                        │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ↓
┌─────────────────────────────────────────────────────────────────┐
│                    ROUTES (server.js)                           │
│  Still using old code - BUT now will use services below         │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ↓
    ┌────────────────────────────────────────┐
    │  🚀 SERVICES (Next Step)               │
    │  - AssetService                        │
    │  - TransactionService                  │
    │  - PortfolioService                    │
    │  - ValidatorService                    │
    └────────┬─────────────────────┬─────────┘
             │                     │
             ↓                     ↓
    ┌───────────────────┐ ┌──────────────────┐
    │ DEPENDENCY        │ │ REPOSITORIES ✅  │
    │ INJECTION         │ │ (NEW - READY)    │
    │ CONTAINER ✅      │ │                  │
    │ (NEW - READY)     │ │ ├─ BaseRepository│
    │                   │ │ ├─ AssetRepository
    │ Manages:          │ │ ├─ TransactionRepo
    │ - Dependencies    │ │ └─ (Extensible) │
    │ - Lifecycle       │ └──────┬───────────┘
    │ - Configuration   │        │
    └───────────────────┘        ↓
                        ┌───────────────────┐
                        │  MONGODB QUERIES  │
                        │  - Assets         │
                        │  - Transactions   │
                        │  - Config         │
                        └───────────────────┘
```

## Data Flow Example: Create Asset

```
OLD WAY (Current server.js):
─────────────────────────
Request
  │
  ├─→ Validate fields
  ├─→ Calculate value (inline logic)
  ├─→ Connect to DB (direct)
  ├─→ Insert asset
  ├─→ Insert transaction
  ├─→ Transform response
  └─→ Send response

NEW WAY (After refactoring):
──────────────────────────
Request
  │
  ├─→ Controller
  │    │
  │    ├─→ AssetService.create()
  │         │
  │         ├─→ Validate with ValidatorService
  │         ├─→ Calculate value
  │         ├─→ AssetRepository.create()  (via Container)
  │         │    └─→ BaseRepository.create()
  │         │         └─→ MongoDB
  │         ├─→ TransactionService.create()
  │         │    └─→ TransactionRepository.create()
  │         │         └─→ MongoDB
  │         └─→ Return result
  │
  └─→ Send response

BENEFITS:
✅ Testable: Mock repositories
✅ Maintainable: Logic separated by concern
✅ Extensible: Add new services without changing routes
✅ Reusable: Services used across controllers
```

## Dependency Injection Flow

```
Container.register('assetRepository', (c) => new AssetRepository(db))
  │
  └─→ When resolved: Container.resolve('assetRepository')
      │
      └─→ Creates: new AssetRepository(db)
          │
          └─→ Returns: Singleton instance

Container.register('assetService', (c) => new AssetService(
  c.resolve('assetRepository'),
  c.resolve('transactionRepository')
))
  │
  └─→ When resolved: Injects dependencies automatically
      │
      └─→ AssetService gets:
          ├─ assetRepository (to read/write assets)
          └─ transactionRepository (to manage transactions)
```

## Repository Method Hierarchy

```
BaseRepository (Abstract)
├── Common CRUD Methods
│   ├── create()
│   ├── findById()
│   ├── findOne()
│   ├── findAll()
│   ├── update()
│   ├── updateWithOperators()
│   ├── delete()
│   ├── count()
│   ├── exists()
│   └── aggregate()
│
└── Inherited by:
    │
    ├─→ AssetRepository
    │   └── Asset-Specific Queries
    │       ├── findActiveAssets()
    │       ├── getDistribution()
    │       ├── getTotalValue()
    │       ├── getBestPerformer()
    │       ├── findByType()
    │       ├── searchByName()
    │       └── (more...)
    │
    └─→ TransactionRepository
        └── Transaction-Specific Queries
            ├── findByAsset()
            ├── getRecentTransactions()
            ├── getHistoricalData()
            ├── getMonthlySummary()
            ├── findByDateRange()
            └── (more...)
```

## SOLID Principles in Action

```
SRP - Single Responsibility Principle
──────────────────────────────────────
Container       → Only manages dependencies
BaseRepository  → Only provides common data operations
AssetRepository → Only asset-related queries
Services        → Only business logic

OCP - Open/Closed Principle
────────────────────────────
✅ Add new repository (ConfigRepository) without changing existing
✅ Add new service (UserService) without changing existing
✅ Add new controller without changing existing

LSP - Liskov Substitution Principle
────────────────────────────────────
Any repository can substitute for BaseRepository
Any service can substitute in a controller

ISP - Interface Segregation Principle
──────────────────────────────────────
Container → Focused: only resolve()
Repository → Focused: only data operations
Service → Will be: only business logic

DIP - Dependency Inversion Principle
─────────────────────────────────────
                      ↗─ AssetRepository ──↘
Services depend on    → Container       → MockRepository
abstractions          ↖─ TransactionRepo ↙

Controllers depend on Container, not specific services
```

## Testing Strategy with New Architecture

```
UNIT TESTS
──────────
Container.test.js
  └─ Register services
  └─ Resolve services
  └─ Error handling

BaseRepository.test.js
  └─ CRUD operations
  └─ ID transformation
  └─ Error handling

AssetRepository.test.js
  └─ findActiveAssets()
  └─ getDistribution()
  └─ getTotalValue()
  └─ (all asset methods)

TransactionRepository.test.js
  └─ findByAsset()
  └─ getHistoricalData()
  └─ (all transaction methods)

INTEGRATION TESTS
─────────────────
AssetService.test.js
  └─ Service uses Repository
  └─ Mock dependencies
  └─ Verify business logic

BASELINE TESTS
──────────────
api-contracts.test.js (35 tests)
  └─ All passing ✅
  └─ Regression prevention
  └─ API contract enforcement
```

## File Changes Summary

| File | Status | Purpose |
|------|--------|---------|
| `server.js` | ⚪ Unchanged | Old code still works |
| `src/di/Container.js` | 🟢 NEW | Dependency injection |
| `src/repositories/BaseRepository.js` | 🟢 NEW | Base data access |
| `src/repositories/AssetRepository.js` | 🟢 NEW | Asset queries |
| `src/repositories/TransactionRepository.js` | 🟢 NEW | Transaction queries |
| `tests/baseline/*` | ✅ Passing | Safety net |

**RESULT**: Zero breaking changes, clean new architecture ready for services!
