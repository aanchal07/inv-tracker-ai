# Frontend Code Readability & Code Smell Improvements Plan

## Executive Summary

The frontend codebase has **40+ string comparison conditionals**, **4 components over 300 lines**, and **1,020-line App.jsx** with excessive complexity. The primary code smells are:
- Magic strings for asset types (no constants)
- Nested conditionals and 7-level ternary chains
- Duplicated validation/formatting logic
- Mixed state management patterns
- Component over-responsibility

**Impact**: Hard to maintain, error-prone when adding features, difficult for new developers to understand.

---

## Critical Code Smells Identified

### 1. Magic String Conditionals (40+ occurrences)
**Pattern throughout codebase:**
```javascript
// SnapshotForm.jsx:51, App.jsx:182, SnapshotHistory.jsx:55-63
if (assetType === 'Stock') { ... }
else if (assetType === 'Mutual Fund') { ... }
else if (assetType === 'Bank Account' || assetType === 'Bank') { ... }
else if (assetType === 'Fixed Deposit') { ... }
```

**Files affected:**
- [SnapshotForm.jsx:51-69, 164-325](frontend/src/views/forms/SnapshotForm.jsx)
- [SnapshotHistory.jsx:54-67, 69-147](frontend/src/views/components/SnapshotHistory.jsx)
- [App.jsx:182, 697-698, 821, 839](frontend/src/App.jsx)
- [AssetModel.js:284](frontend/src/models/AssetModel.js)

### 2. 7-Level Nested Ternary (Unreadable Routing)
**[App.jsx:499-577](frontend/src/App.jsx:499-577)** - View rendering logic:
```javascript
{selectedAssetId ? (
  <AssetDetailView ... />
) : currentView === 'capital-gains' ? (
  <CapitalGainsPage ... />
) : currentView === 'asset-groups' ? (
  <AssetGroupsPage ... />
) : currentView === 'bulk-import' ? (
  // ... 3 more levels ...
) : (
  <DashboardView ... />
)}
```

### 3. Mega Component Anti-Pattern
**[App.jsx](frontend/src/App.jsx)** - 1,020 lines with multiple responsibilities:
- Global state management (8 useState hooks)
- Modal orchestration (6 modal states)
- Navigation/routing
- 4 inline page components (584-1018)
- Event handler coordination (20+ handlers)

### 4. Duplicated Code Patterns
- **Currency formatting**: Defined in 3 places (SnapshotForm.jsx:156-162, CloseFDForm.jsx:117-123, ConfigModel)
- **Date formatting**: 3 different implementations
- **Validation logic**: Scattered across 4 components
- **Inline CSS**: Duplicated form styles in 4 files

### 5. Complex Nested Conditionals
**[CloseFDForm.jsx:284-296](frontend/src/views/forms/CloseFDForm.jsx:284-296)**:
```javascript
{formatCurrency(
  (parseFloat(formData.actualReceived) || 0) +
  (parseFloat(formData.tdsDeducted) || 0) -
  principal
)}
{principal > 0 && (
  <span className="text-xs ml-1">
    ({(((parseFloat(formData.actualReceived) || 0) +
       (parseFloat(formData.tdsDeducted) || 0) -
       principal) / principal * 100).toFixed(2)}%)
  </span>
)}
```

---

## Improvement Plan (Prioritized)

### Phase 1: Foundation - Constants & Type Safety (2 days)

#### 1.1 Create Asset Type Constants
**Create:** `frontend/src/constants/assetTypes.js`
```javascript
export const AssetType = {
  STOCK: 'Stock',
  MUTUAL_FUND: 'Mutual Fund',
  FIXED_DEPOSIT: 'Fixed Deposit',
  BANK_ACCOUNT: 'Bank Account'
};

// Reverse mapping for backend compatibility
export const ASSET_TYPE_BACKEND_MAP = {
  [AssetType.STOCK]: 'STOCK',
  [AssetType.MUTUAL_FUND]: 'MUTUAL_FUND',
  [AssetType.FIXED_DEPOSIT]: 'FIXED_DEPOSIT',
  [AssetType.BANK_ACCOUNT]: 'BANK_ACCOUNT'
};

// Helper to check if bank account (handles legacy 'Bank' type)
export const isBankAccount = (type) =>
  type === AssetType.BANK_ACCOUNT || type === 'Bank';
```

**Impact:** Replace 40+ magic string comparisons with constants

**Files to update:**
- [SnapshotForm.jsx](frontend/src/views/forms/SnapshotForm.jsx) - 15 occurrences
- [SnapshotHistory.jsx](frontend/src/views/components/SnapshotHistory.jsx) - 12 occurrences
- [App.jsx](frontend/src/App.jsx) - 8 occurrences
- [AssetModel.js](frontend/src/models/AssetModel.js) - 5 occurrences

#### 1.2 Create Shared Utility Functions
**Create:** `frontend/src/utils/formatting.js`
```javascript
export const formatCurrency = (value, currency = 'INR') => {
  if (value === null || value === undefined) return '-';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(value);
};

export const formatDate = (dateString) => {
  if (!dateString) return '-';
  return new Date(dateString).toLocaleDateString('en-IN');
};

export const formatPercentage = (value, decimals = 2) => {
  if (value === null || value === undefined) return '-';
  return `${value.toFixed(decimals)}%`;
};
```

**Consolidates:** 3 different currency formatting implementations

---

### Phase 2: Component Decomposition (3 days)

#### 2.1 Extract View Components from App.jsx

**Problem:** App.jsx has 1,020 lines with 4 inline components

**Solution:** Extract to separate files

**Create:** `frontend/src/views/pages/DashboardPage.jsx`
```javascript
// Extract lines 584-673 from App.jsx
export const DashboardPage = ({
  summary,
  config,
  activeChartAssetId,
  onAssetClick,
  onRecordSnapshot,
  onEditAsset,
  onDeleteAsset,
  onDeleteAssetPermanent,
  onClearChartAsset,
  onToggleSidebar
}) => {
  return (
    <div className="flex-1 overflow-auto p-4">
      {/* Dashboard content from App.jsx:584-673 */}
    </div>
  );
};
```

**Create:** `frontend/src/views/pages/AssetDetailPage.jsx`
```javascript
// Extract lines 675-871 from App.jsx
export const AssetDetailPage = ({ asset, summary, onBack, onRecordSnapshot }) => {
  // Asset detail logic
};
```

**Create:** `frontend/src/views/components/QuarterlyBreakdownTable.jsx`
```javascript
// Extract lines 873-958 from App.jsx
export const QuarterlyBreakdownTable = ({ breakdown }) => {
  // Quarterly breakdown rendering
};
```

**Create:** `frontend/src/views/components/FDDetailsSection.jsx`
```javascript
// Extract lines 960-1018 from App.jsx
export const FDDetailsSection = ({ asset }) => {
  // FD details rendering
};
```

**Result:** App.jsx reduces from 1,020 → ~400 lines

#### 2.2 Replace Nested Ternary with Route Map

**Problem:** 7-level nested ternary for view routing ([App.jsx:499-577](frontend/src/App.jsx:499-577))

**Solution:** Component registry pattern

**Update:** `frontend/src/App.jsx`
```javascript
import { DashboardPage } from './views/pages/DashboardPage';
import { AssetDetailPage } from './views/pages/AssetDetailPage';
import { CapitalGainsPage } from './views/pages/CapitalGainsPage';
import { AssetGroupsPage } from './views/pages/AssetGroupsPage';
import { BulkImportPage } from './views/pages/BulkImportPage';
import { BankAccountImportPage } from './views/pages/BankAccountImportPage';
import { StockImportPage } from './views/pages/StockImportPage';
import { ArchivedAssetsPage } from './views/pages/ArchivedAssetsPage';

const ROUTE_COMPONENTS = {
  'dashboard': DashboardPage,
  'capital-gains': CapitalGainsPage,
  'asset-groups': AssetGroupsPage,
  'bulk-import': BulkImportPage,
  'bank-account-import': BankAccountImportPage,
  'stock-import': StockImportPage,
  'archived-assets': ArchivedAssetsPage
};

function App() {
  const { currentView, selectedAssetId, ... } = useAppController();

  const renderView = () => {
    // Handle asset detail view first
    if (selectedAssetId) {
      return <AssetDetailPage asset={...} onBack={...} />;
    }

    // Render page based on currentView
    const PageComponent = ROUTE_COMPONENTS[currentView] || DashboardPage;
    return <PageComponent {...pageProps} />;
  };

  return (
    <div className="flex h-screen">
      <Sidebar ... />
      <main className="flex-1">
        {renderView()}
      </main>
    </div>
  );
}
```

**Benefits:**
- Easy to add new views (add to ROUTE_COMPONENTS)
- Readable routing logic
- No deeply nested ternaries

---

### Phase 3: Conditional Logic Cleanup (2 days)

#### 3.1 Replace Type-Specific Rendering with Strategy Pattern

**Problem:** [SnapshotForm.jsx:164-325](frontend/src/views/forms/SnapshotForm.jsx:164-325) - 162-line switch for rendering fields

**Solution:** Component registry based on asset type

**Create:** `frontend/src/views/forms/renderers/index.js`
```javascript
import { StockSnapshotFields } from './StockSnapshotFields';
import { MutualFundSnapshotFields } from './MutualFundSnapshotFields';
import { FixedDepositSnapshotFields } from './FixedDepositSnapshotFields';
import { BankAccountSnapshotFields } from './BankAccountSnapshotFields';
import { AssetType } from '../../../constants/assetTypes';

export const SNAPSHOT_FIELD_RENDERERS = {
  [AssetType.STOCK]: StockSnapshotFields,
  [AssetType.MUTUAL_FUND]: MutualFundSnapshotFields,
  [AssetType.FIXED_DEPOSIT]: FixedDepositSnapshotFields,
  [AssetType.BANK_ACCOUNT]: BankAccountSnapshotFields
};
```

**Update:** [SnapshotForm.jsx](frontend/src/views/forms/SnapshotForm.jsx)
```javascript
import { SNAPSHOT_FIELD_RENDERERS } from './renderers';
import { AssetType } from '../../constants/assetTypes';

const SnapshotForm = ({ asset, onSubmit, onCancel }) => {
  const assetType = asset?.type || asset?.assetType;
  const FieldRenderer = SNAPSHOT_FIELD_RENDERERS[assetType];

  if (!FieldRenderer) {
    return <div className="text-red-500">Unsupported asset type: {assetType}</div>;
  }

  return (
    <form onSubmit={handleSubmit}>
      {/* Common fields */}
      <div className="mb-4">
        <label>Date</label>
        <input type="date" ... />
      </div>

      {/* Type-specific fields */}
      <FieldRenderer
        formData={formData}
        onChange={handleChange}
        errors={errors}
      />

      {/* Submit buttons */}
    </form>
  );
};
```

**Create:** `frontend/src/views/forms/renderers/StockSnapshotFields.jsx`
```javascript
export const StockSnapshotFields = ({ formData, onChange, errors }) => (
  <>
    <div className="mb-4">
      <label>Quantity</label>
      <input
        type="number"
        name="quantity"
        value={formData.quantity || ''}
        onChange={onChange}
        className={errors.quantity ? 'border-red-500' : ''}
      />
      {errors.quantity && <p className="text-red-500 text-xs">{errors.quantity}</p>}
    </div>

    <div className="mb-4">
      <label>Unit Price (USD)</label>
      <input
        type="number"
        name="unitPriceUsd"
        value={formData.unitPriceUsd || ''}
        onChange={onChange}
      />
    </div>

    {/* ... more stock fields ... */}
  </>
);
```

**Result:** SnapshotForm.jsx reduces from 425 → ~150 lines

#### 3.2 Simplify Nested Conditionals in CloseFDForm

**Problem:** Complex calculation logic ([CloseFDForm.jsx:284-296](frontend/src/views/forms/CloseFDForm.jsx:284-296))

**Solution:** Extract calculation functions

**Create:** `frontend/src/utils/fdCalculations.js`
```javascript
export const calculateTotalReceived = (actualReceived, tdsDeducted) => {
  const received = parseFloat(actualReceived) || 0;
  const tds = parseFloat(tdsDeducted) || 0;
  return received + tds;
};

export const calculateInterestEarned = (totalReceived, principal) => {
  return totalReceived - principal;
};

export const calculateReturnPercentage = (interestEarned, principal) => {
  if (principal <= 0) return 0;
  return (interestEarned / principal) * 100;
};
```

**Update:** [CloseFDForm.jsx](frontend/src/views/forms/CloseFDForm.jsx)
```javascript
import { calculateTotalReceived, calculateInterestEarned, calculateReturnPercentage } from '../../utils/fdCalculations';

const CloseFDForm = ({ asset, onSubmit, onCancel }) => {
  const totalReceived = calculateTotalReceived(formData.actualReceived, formData.tdsDeducted);
  const interestEarned = calculateInterestEarned(totalReceived, principal);
  const returnPct = calculateReturnPercentage(interestEarned, principal);

  return (
    <form>
      {/* ... form fields ... */}

      {formData.actualReceived && (
        <div className="bg-green-50 p-4 rounded-lg">
          <p className="text-sm font-medium mb-2">Summary</p>
          <SummaryRow label="Amount Received" value={formatCurrency(totalReceived)} />
          <SummaryRow label="Interest Earned" value={formatCurrency(interestEarned)} />
          {principal > 0 && (
            <SummaryRow
              label="Return"
              value={`${formatCurrency(interestEarned)} (${returnPct.toFixed(2)}%)`}
            />
          )}
        </div>
      )}
    </form>
  );
};

// Extract inline component
const SummaryRow = ({ label, value }) => (
  <div className="flex justify-between text-sm">
    <span>{label}:</span>
    <span className="font-bold">{value}</span>
  </div>
);
```

**Benefits:**
- Calculation logic testable
- Cleaner JSX rendering
- Reusable across components

#### 3.3 Simplify Null/Undefined Checks

**Problem:** Redundant checks like `value !== null && value !== undefined`

**Solution:** Create utility functions

**Create:** `frontend/src/utils/validators.js`
```javascript
export const hasValue = (value) => value !== null && value !== undefined;

export const isEmptyString = (value) => value === '' || value === null || value === undefined;

export const parseNumber = (value, defaultValue = 0) => {
  const parsed = parseFloat(value);
  return isNaN(parsed) ? defaultValue : parsed;
};
```

**Usage:**
```javascript
// Before: snapshot.balance !== null && snapshot.balance !== undefined
// After: hasValue(snapshot.balance)

// Before: (parseFloat(formData.actualReceived) || 0)
// After: parseNumber(formData.actualReceived)
```

---

### Phase 4: State Management Cleanup (2 days)

#### 4.1 Consolidate Modal State in AppController

**Problem:** Modal state split between App.jsx local state (8 variables) and controller

**Solution:** Move all modal state to AppController

**Update:** `frontend/src/controllers/AppController.js`
```javascript
class AppController {
  constructor() {
    this.state = {
      // Data state
      summary: {},
      config: {},

      // Navigation state
      currentView: 'dashboard',
      selectedAssetId: null,

      // Modal state (consolidated)
      modals: {
        clearData: false,
        snapshot: false,
        closeFD: false,
        assetDetail: false
      },

      // Modal context
      modalContext: {
        snapshotAsset: null,
        closeFDAsset: null,
        latestSnapshot: null
      },

      // UI state
      sidebarOpen: false,
      loading: false,
      error: null
    };
  }

  // Modal management methods
  openSnapshotModal(asset, latestSnapshot = null) {
    this.setState({
      modals: { ...this.state.modals, snapshot: true },
      modalContext: { ...this.state.modalContext, snapshotAsset: asset, latestSnapshot }
    });
  }

  closeSnapshotModal() {
    this.setState({
      modals: { ...this.state.modals, snapshot: false },
      modalContext: { ...this.state.modalContext, snapshotAsset: null, latestSnapshot: null }
    });
  }

  // ... similar methods for other modals
}
```

**Update:** [App.jsx](frontend/src/App.jsx)
```javascript
// Remove all local modal useState hooks (lines 78-91)
// Use controller state directly
const { modals, modalContext, controller } = useAppController();

return (
  <div>
    {/* ... */}

    {modals.snapshot && (
      <Modal isOpen={modals.snapshot} onClose={controller.closeSnapshotModal}>
        <SnapshotForm
          asset={modalContext.snapshotAsset}
          latestSnapshot={modalContext.latestSnapshot}
          onSubmit={handleSnapshotSubmit}
          onCancel={controller.closeSnapshotModal}
        />
      </Modal>
    )}
  </div>
);
```

**Result:** Removes 8 useState hooks, centralizes modal logic

#### 4.2 Extract Common Loading/Error State Hook

**Problem:** Each component manages own loading/error state

**Create:** `frontend/src/hooks/useAsyncOperation.js`
```javascript
import { useState, useCallback } from 'react';

export const useAsyncOperation = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const execute = useCallback(async (asyncFn) => {
    setLoading(true);
    setError(null);
    try {
      const result = await asyncFn();
      return result;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return { loading, error, execute, clearError };
};
```

**Usage in components:**
```javascript
// Before:
const [loading, setLoading] = useState(false);
const [error, setError] = useState(null);
try {
  setLoading(true);
  const data = await fetchData();
  // ...
} catch (err) {
  setError(err.message);
} finally {
  setLoading(false);
}

// After:
const { loading, error, execute } = useAsyncOperation();
await execute(() => fetchData());
```

---

### Phase 5: Validation & Styling Consolidation (1 day)

#### 5.1 Create Shared Validation Schema

**Problem:** Validation logic duplicated across 4 components

**Create:** `frontend/src/validation/assetValidation.js`
```javascript
import { AssetType } from '../constants/assetTypes';

export const validateSnapshot = (assetType, formData) => {
  const errors = {};

  // Common validation
  if (!formData.date) {
    errors.date = 'Date is required';
  }

  // Type-specific validation
  switch (assetType) {
    case AssetType.STOCK:
      if (!formData.quantity || formData.quantity <= 0) {
        errors.quantity = 'Quantity must be greater than 0';
      }
      if (!formData.unitPriceUsd || formData.unitPriceUsd <= 0) {
        errors.unitPriceUsd = 'Unit price is required';
      }
      break;

    case AssetType.MUTUAL_FUND:
      if (!formData.units || formData.units <= 0) {
        errors.units = 'Units must be greater than 0';
      }
      if (!formData.navInr || formData.navInr <= 0) {
        errors.navInr = 'NAV is required';
      }
      break;

    case AssetType.BANK_ACCOUNT:
      if (formData.balance === null || formData.balance === undefined) {
        errors.balance = 'Balance is required';
      }
      break;

    case AssetType.FIXED_DEPOSIT:
      // FD doesn't require additional fields for snapshot
      break;
  }

  return errors;
};
```

**Usage:**
```javascript
import { validateSnapshot } from '../../validation/assetValidation';

const SnapshotForm = ({ asset, ... }) => {
  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = validateSnapshot(asset.type, formData);

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    onSubmit(formData);
  };
};
```

#### 5.2 Extract Shared Form Styles

**Problem:** Form styles duplicated in 4 files

**Create:** `frontend/src/styles/formStyles.js`
```javascript
export const formStyles = {
  container: "bg-white rounded-lg shadow-lg p-6",
  title: "text-xl font-bold mb-4",
  label: "block text-sm font-medium text-gray-700 mb-1",
  input: "w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500",
  inputError: "w-full px-3 py-2 border border-red-500 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500",
  error: "text-red-500 text-xs mt-1",
  buttonPrimary: "bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600",
  buttonSecondary: "bg-gray-200 text-gray-700 px-4 py-2 rounded hover:bg-gray-300"
};
```

**Or use Tailwind @apply in global CSS:**
```css
/* frontend/src/index.css */
@layer components {
  .form-input {
    @apply w-full px-3 py-2 border border-gray-300 rounded-md;
    @apply focus:outline-none focus:ring-2 focus:ring-blue-500;
  }

  .form-input-error {
    @apply form-input border-red-500 focus:ring-red-500;
  }

  .form-label {
    @apply block text-sm font-medium text-gray-700 mb-1;
  }
}
```

---

## Implementation Order

### Week 1: Foundation
1. **Day 1**: Create constants (assetTypes.js, formatting.js, validators.js)
2. **Day 2**: Replace all magic strings with constants (40+ occurrences)

### Week 2: Component Decomposition
3. **Day 3-4**: Extract view components from App.jsx (4 components)
4. **Day 5**: Replace nested ternary with route map

### Week 3: Conditional Cleanup
5. **Day 6-7**: Create snapshot field renderers (strategy pattern)
6. **Day 8**: Extract FD calculation utilities

### Week 4: State & Validation
7. **Day 9-10**: Consolidate modal state in AppController
8. **Day 11**: Create shared validation schema
9. **Day 12**: Extract shared form styles

---

## Verification Steps

After implementing all improvements:

### 1. Code Metrics Check
```bash
# Count remaining magic strings
grep -r "'Stock'" frontend/src/ | wc -l  # Should be 0
grep -r "'Mutual Fund'" frontend/src/ | wc -l  # Should be 0

# Check component line counts
wc -l frontend/src/App.jsx  # Should be ~400 (down from 1,020)
wc -l frontend/src/views/forms/SnapshotForm.jsx  # Should be ~150 (down from 425)
```

### 2. Manual Testing
- Create snapshot for each asset type (Stock, MF, FD, Bank Account)
- Close FD and verify calculations
- Navigate between all views
- Test all modal flows
- Verify error handling

### 3. Code Review Checklist
- [ ] No magic strings for asset types
- [ ] No nested ternaries >3 levels
- [ ] No components >400 lines
- [ ] All formatting uses shared utilities
- [ ] All validation uses shared schema
- [ ] Modal state managed in AppController
- [ ] Calculation logic extracted and testable

---

## Files to Create

```
frontend/src/
├── constants/
│   └── assetTypes.js                    # NEW: Asset type constants
├── utils/
│   ├── formatting.js                    # NEW: Shared formatters
│   ├── validators.js                    # NEW: Validation utilities
│   └── fdCalculations.js                # NEW: FD calculation logic
├── validation/
│   └── assetValidation.js               # NEW: Validation schemas
├── hooks/
│   └── useAsyncOperation.js             # NEW: Loading/error state hook
├── views/
│   ├── pages/
│   │   ├── DashboardPage.jsx            # NEW: Extracted from App.jsx
│   │   └── AssetDetailPage.jsx          # NEW: Extracted from App.jsx
│   ├── components/
│   │   ├── QuarterlyBreakdownTable.jsx  # NEW: Extracted from App.jsx
│   │   └── FDDetailsSection.jsx         # NEW: Extracted from App.jsx
│   └── forms/
│       └── renderers/
│           ├── index.js                 # NEW: Field renderer registry
│           ├── StockSnapshotFields.jsx  # NEW: Stock-specific fields
│           ├── MutualFundSnapshotFields.jsx  # NEW: MF fields
│           ├── FixedDepositSnapshotFields.jsx  # NEW: FD fields
│           └── BankAccountSnapshotFields.jsx  # NEW: Bank fields
```

## Files to Modify

```
frontend/src/
├── App.jsx                              # MODIFY: Reduce from 1,020 → ~400 lines
├── controllers/AppController.js         # MODIFY: Consolidate modal state
├── views/
│   ├── forms/
│   │   ├── SnapshotForm.jsx             # MODIFY: Use field renderers (425 → ~150 lines)
│   │   └── CloseFDForm.jsx              # MODIFY: Extract calculations
│   └── components/
│       ├── SnapshotHistory.jsx          # MODIFY: Use constants + formatters
│       └── AssetList.jsx                # MODIFY: Use constants
└── models/
    └── AssetModel.js                    # MODIFY: Use constants
```

---

## Expected Outcomes

### Quantitative Improvements
| Metric | Before | After | Improvement |
|--------|--------|-------|-------------|
| Magic string occurrences | 40+ | 0 | 100% |
| App.jsx line count | 1,020 | ~400 | 61% reduction |
| SnapshotForm.jsx line count | 425 | ~150 | 65% reduction |
| Max ternary nesting | 7 levels | 2 levels | 71% reduction |
| Components >300 lines | 4 | 0 | 100% |
| Duplicated formatters | 3 | 1 | 67% reduction |
| State management patterns | 3 | 1 | Consolidated |

### Qualitative Improvements
- **Readability**: Eliminate nested conditionals, clear component structure
- **Maintainability**: Adding new asset type = create one new renderer component
- **Testability**: Extracted calculation and validation logic can be unit tested
- **Developer Experience**: Consistent patterns, shared utilities
- **Type Safety**: Constants prevent typos in asset type strings
- **Scalability**: Component registry pattern supports unlimited views/asset types

---

## Critical Files for Implementation

Listed in dependency order (implement top-to-bottom):

1. `frontend/src/constants/assetTypes.js` - Everything depends on this
2. `frontend/src/utils/formatting.js` - Widely used utility
3. `frontend/src/utils/validators.js` - Common validation
4. `frontend/src/utils/fdCalculations.js` - FD-specific logic
5. `frontend/src/validation/assetValidation.js` - Form validation
6. `frontend/src/hooks/useAsyncOperation.js` - Loading state hook
7. `frontend/src/views/forms/renderers/*.jsx` - Field renderers (4 files)
8. `frontend/src/views/pages/DashboardPage.jsx` - Page extraction
9. `frontend/src/views/pages/AssetDetailPage.jsx` - Page extraction
10. `frontend/src/views/components/QuarterlyBreakdownTable.jsx` - Component extraction
11. `frontend/src/controllers/AppController.js` - State consolidation
12. `frontend/src/App.jsx` - Main app refactoring

---

## Post-Implementation: Add Tests

Once code is more testable, add:

```javascript
// tests/utils/fdCalculations.test.js
describe('calculateInterestEarned', () => {
  it('should calculate correct interest', () => {
    const result = calculateInterestEarned(110000, 100000);
    expect(result).toBe(10000);
  });
});

// tests/validation/assetValidation.test.js
describe('validateSnapshot', () => {
  it('should validate stock snapshot', () => {
    const errors = validateSnapshot(AssetType.STOCK, { quantity: -1 });
    expect(errors.quantity).toBe('Quantity must be greater than 0');
  });
});
```

Target: 80% coverage for utilities and validation logic.