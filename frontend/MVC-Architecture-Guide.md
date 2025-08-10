# MVC Architecture Refactoring Guide

## Overview

This guide demonstrates how to restructure the Investment Tracker frontend from a monolithic single-file React application to a clean MVC (Model-View-Controller) architecture.

## Before vs After

### Before (Original Structure)
```
src/
└── App.jsx (700+ lines)
    ├── API calls scattered throughout
    ├── State management mixed with UI
    ├── Business logic embedded in components
    ├── All components in one file
    └── No clear separation of concerns
```

### After (MVC Structure)
```
src/
├── models/              # Data Layer
│   ├── ApiService.js    # Base API communication
│   ├── AssetModel.js    # Asset data operations
│   ├── TransactionModel.js # Transaction data operations
│   ├── ConfigModel.js   # Configuration management
│   └── CalculationService.js # Business logic calculations
├── views/               # Presentation Layer
│   ├── components/      # Reusable UI components
│   ├── forms/          # Form components
│   └── pages/          # Page-level views
├── controllers/         # Business Logic Layer
│   ├── AppController.js # Main application state
│   └── ...Controller.js # Feature-specific controllers
├── hooks/              # Custom React hooks
├── utils/              # Utility functions
└── App.jsx             # Clean application entry point
```

## Architecture Layers

### 1. Models (Data Layer)
**Responsibility**: Handle data operations, API communication, and business logic

#### Key Files:
- **`ApiService.js`**: Centralized HTTP client with error handling
- **`AssetModel.js`**: Asset CRUD operations and validation
- **`TransactionModel.js`**: Transaction operations and formatting
- **`ConfigModel.js`**: Configuration management and currency formatting
- **`CalculationService.js`**: Financial calculations (FD maturity, portfolio totals)

#### Benefits:
- Single source of truth for data operations
- Consistent error handling
- Reusable business logic
- Easy to test and mock

### 2. Views (Presentation Layer)
**Responsibility**: Pure UI components with no business logic

#### Key Files:
- **`components/`**: Reusable UI elements (StatCard, Modal, AssetList)
- **`forms/`**: Form components (AssetForm, TransactionForm)
- **`pages/`**: Full page views (DashboardPage, AssetDetailPage)

#### Benefits:
- Reusable components
- Easy to style and maintain
- Clear component hierarchy
- Testable in isolation

### 3. Controllers (Business Logic Layer)
**Responsibility**: Coordinate between models and views, manage application state

#### Key Files:
- **`AppController.js`**: Main application state and navigation
- **Feature controllers**: Handle specific business flows

#### Benefits:
- Centralized state management
- Clear data flow
- Easier debugging
- Separation of concerns

## Migration Steps

### Step 1: Extract Models
```javascript
// Before: Direct API calls in components
const response = await fetch('/api/assets');

// After: Centralized in models
import AssetModel from './models/AssetModel.js';
const assets = await AssetModel.getSummary();
```

### Step 2: Create Reusable Views
```javascript
// Before: Inline component definitions
const StatCard = ({ title, value }) => (/* JSX */);

// After: Separate component files
import StatCard from './views/components/StatCard.jsx';
```

### Step 3: Implement Controllers
```javascript
// Before: State scattered throughout
const [assets, setAssets] = useState([]);
const [loading, setLoading] = useState(false);

// After: Centralized in controller
import { useAppController } from './controllers/AppController.js';
const { assets, loading, controller } = useAppController();
```

### Step 4: Refactor App Component
```javascript
// Before: 700+ line monolithic component
function App() {
  // All logic mixed together
}

// After: Clean orchestration
function App() {
  const { controller, ...state } = useAppController();
  
  useEffect(() => {
    controller.initialize();
  }, []);
  
  return <div>{/* Clean JSX */}</div>;
}
```

## Key Benefits

### 1. **Separation of Concerns**
- Each layer has a single responsibility
- Changes in one layer don't affect others
- Easier to reason about code

### 2. **Reusability**
- Models can be used across different views
- Views can be reused in different contexts
- Controllers can manage multiple views

### 3. **Testability**
- Models can be unit tested independently
- Views can be tested in isolation
- Controllers can be tested with mocked dependencies

### 4. **Maintainability**
- Clear file structure
- Easier to find and modify code
- Better code organization

### 5. **Scalability**
- Easy to add new features
- Clear patterns for extension
- Better team collaboration

## Implementation Examples

### Model Example
```javascript
// AssetModel.js
class AssetModel {
  static async create(assetData) {
    const validation = this.validateAssetData(assetData);
    if (!validation.isValid) {
      throw new Error(validation.errors.join(', '));
    }
    return await ApiService.post('/api/assets', assetData);
  }
  
  static validateAssetData(data) {
    // Validation logic
  }
}
```

### View Example
```javascript
// AssetList.jsx
const AssetList = ({ assets, onAssetClick, onEditAsset }) => {
  return (
    <div>
      {assets.map(asset => (
        <AssetCard 
          key={asset.id}
          asset={asset}
          onClick={() => onAssetClick(asset.id)}
          onEdit={() => onEditAsset(asset)}
        />
      ))}
    </div>
  );
};
```

### Controller Example
```javascript
// AppController.js
class AppController {
  async createAsset(assetData) {
    try {
      await AssetModel.create(assetData);
      this.closeAssetModal();
      await this.refreshData();
    } catch (error) {
      this.handleError(error);
    }
  }
}
```

## Migration Checklist

- [ ] Extract API calls to service layer
- [ ] Move business logic to models
- [ ] Create reusable view components
- [ ] Implement controller for state management
- [ ] Refactor main App component
- [ ] Add proper error handling
- [ ] Update imports and dependencies
- [ ] Test individual components
- [ ] Verify end-to-end functionality

## Best Practices

1. **Keep views pure**: No business logic in UI components
2. **Centralize API calls**: All HTTP requests go through models
3. **Validate in models**: Data validation at the model layer
4. **Use controllers for coordination**: Controllers orchestrate models and views
5. **Handle errors globally**: Consistent error handling patterns
6. **Maintain single responsibility**: Each file/class has one clear purpose

## File Naming Conventions

- **Models**: `[Feature]Model.js` (e.g., `AssetModel.js`)
- **Views**: `[ComponentName].jsx` (e.g., `AssetList.jsx`)
- **Controllers**: `[Feature]Controller.js` (e.g., `AppController.js`)
- **Services**: `[Purpose]Service.js` (e.g., `ApiService.js`)
- **Utils**: `[purpose].js` (e.g., `constants.js`)

This architecture provides a solid foundation for a scalable, maintainable React application while preserving all the original functionality of the Investment Tracker.
