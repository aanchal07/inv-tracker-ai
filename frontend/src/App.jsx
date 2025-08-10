/**
 * App Component - Refactored with MVC Architecture
 * This demonstrates how the original App.jsx would look with MVC structure
 * 
 * Key Changes:
 * 1. Models handle all data operations and business logic
 * 2. Views are pure presentation components
 * 3. Controllers manage state and coordinate between models and views
 * 4. Clear separation of concerns
 */

import React, { useEffect } from 'react';

// Models
import AssetModel from './models/AssetModel.js';
import TransactionModel from './models/TransactionModel.js';
import ConfigModel from './models/ConfigModel.js';

// Views
import StatCard from './views/components/StatCard.jsx';
import Modal from './views/components/Modal.jsx';
import AssetList from './views/components/AssetList.jsx';
import TransactionLog from './views/components/TransactionLog.jsx';
import AssetForm from './views/forms/AssetForm.jsx';
import TransactionForm from './views/forms/TransactionForm.jsx';

// Controllers
import { useAppController } from './controllers/AppController.js';

// Utils
import { ASSET_TYPES, CURRENCIES } from './utils/constants.js';

function App() {
  // Get state and controller from the App Controller
  const {
    // Data state
    summary,
    config,
    loading,
    error,
    
    // Modal states
    isAssetModalOpen,
    isTxModalOpen,
    isSettingsModalOpen,
    isConfirmModalOpen,
    
    // Modal data
    editableAsset,
    transactionAssetId,
    confirmAction,
    
    // Navigation state
    selectedAssetId,
    activeChartAssetId,
    
    // Controller instance
    controller
  } = useAppController();

  // Initialize app on mount
  useEffect(() => {
    controller.initialize();
  }, [controller]);

  // Event Handlers (delegated to controller)
  const handleAddAsset = () => {
    controller.openAssetModal();
  };

  const handleEditAsset = (asset) => {
    controller.openAssetModal(asset);
  };

  const handleDeleteAsset = (assetId) => {
    const deleteAction = async () => {
      try {
        await AssetModel.delete(assetId);
        controller.goToDashboard(); // Go back to dashboard after deleting
        await controller.refreshData();
      } catch (error) {
        controller.handleError(error);
      }
    };
    
    controller.openConfirmModal(deleteAction);
  };

  const handleAddTransaction = (assetId) => {
    controller.openTransactionModal(assetId);
  };

  const handleAssetSubmit = async (formData) => {
    if (editableAsset) {
      // Update existing asset
      const payload = { 
        name: formData.name, 
        type: formData.type, 
        metadata: formData.metadata 
      };
      await AssetModel.update(editableAsset.id, payload);
    } else {
      // Create new asset
      await AssetModel.create(formData);
    }
    
    controller.closeAssetModal();
    await controller.refreshData();
  };

  const handleTransactionSubmit = async (transactionData) => {
    await TransactionModel.create(transactionData);
    controller.closeTransactionModal();
    await controller.refreshData();
  };

  const handleSettingsSubmit = async (settingsData) => {
    try {
      await ConfigModel.update(settingsData);
      controller.updateConfig(settingsData);
      controller.closeSettingsModal();
      await controller.refreshData();
    } catch (error) {
      controller.handleError(error);
    }
  };

  const handleAssetClick = (assetId) => {
    if (selectedAssetId) {
      controller.setActiveChartAsset(assetId);
    } else {
      controller.selectAsset(assetId);
    }
  };

  const handleConfirmAction = async () => {
    try {
      await confirmAction();
      controller.closeConfirmModal();
    } catch (error) {
      controller.handleError(error);
      controller.closeConfirmModal();
    }
  };

  // Loading State
  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen bg-slate-100">
        <p className="text-xl text-gray-500 animate-pulse">Loading Dashboard...</p>
      </div>
    );
  }

  // Error State
  if (error) {
    return (
      <div className="bg-slate-100 min-h-screen flex justify-center items-center p-4">
        <div className="w-full max-w-lg text-center p-8 bg-white border border-red-300 rounded-lg shadow-xl">
          <i className="fas fa-exclamation-triangle text-5xl text-red-500 mb-6"></i>
          <h2 className="text-2xl font-bold text-red-800 mb-3">Connection Error</h2>
          <p className="text-gray-700 mb-4">The application could not connect to the backend server.</p>
          <div className="text-left bg-red-50 p-3 rounded-md border-red-200">
            <p className="text-sm text-gray-600 font-semibold">Error Details:</p>
            <p className="text-sm text-red-700 break-words">{error}</p>
          </div>
          <button 
            onClick={() => controller.refreshData()} 
            className="mt-6 btn btn-primary"
          >
            Try to reconnect
          </button>
        </div>
      </div>
    );
  }

  // Main App Render
  return (
    <div className="bg-slate-100 min-h-screen font-sans text-gray-800">
      <div className="p-4 md:p-6 lg:p-8">
        {/* Global Styles */}
        <style>{`
          .btn {
            padding: 0.5rem 1rem; 
            border-radius: 0.375rem; 
            font-weight: 600; 
            color: white; 
            transition: background-color 0.2s; 
            box-shadow: 0 1px 3px 0 rgba(0,0,0,0.1);
          }
          .btn:hover { filter: brightness(1.1); }
          .btn-primary { background-color: #2563eb; }
          .btn-secondary { background-color: #6b7280; color: white; }
          .btn-danger { background-color: #dc2626; }
        `}</style>

        {/* Modals */}
        <Modal 
          isOpen={isAssetModalOpen} 
          onClose={() => controller.closeAssetModal()}
          title={editableAsset ? "Edit Asset" : "Add New Asset"}
        >
          <AssetForm
            asset={editableAsset}
            onSubmit={handleAssetSubmit}
            onCancel={() => controller.closeAssetModal()}
          />
        </Modal>

        <Modal 
          isOpen={isTxModalOpen} 
          onClose={() => controller.closeTransactionModal()}
          title="Add Transaction"
        >
          <TransactionForm
            assetId={transactionAssetId}
            onSubmit={handleTransactionSubmit}
            onCancel={() => controller.closeTransactionModal()}
          />
        </Modal>

        <Modal 
          isOpen={isSettingsModalOpen} 
          onClose={() => controller.closeSettingsModal()}
          title="Settings"
        >
          <form onSubmit={(e) => {
            e.preventDefault();
            const currency = e.target.elements.currency.value;
            handleSettingsSubmit({ currency });
          }} className="space-y-4">
            <div>
              <label htmlFor="currency">Currency</label>
              <select name="currency" id="currency" defaultValue={config.currency}>
                {CURRENCIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-4 pt-4">
              <button 
                type="button" 
                onClick={() => controller.closeSettingsModal()} 
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">Save</button>
            </div>
          </form>
        </Modal>

        <Modal 
          isOpen={isConfirmModalOpen} 
          onClose={() => controller.closeConfirmModal()}
          title="Are you sure?"
        >
          <div className="text-center">
            <p className="text-gray-600 mb-6">This action cannot be undone.</p>
            <div className="flex justify-center gap-4">
              <button 
                onClick={() => controller.closeConfirmModal()} 
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button 
                onClick={handleConfirmAction} 
                className="btn btn-danger"
              >
                Delete
              </button>
            </div>
          </div>
        </Modal>

        {/* Main Content */}
        {selectedAssetId ? (
          // Asset Detail Page
          <AssetDetailView 
            assetId={selectedAssetId}
            summary={summary}
            config={config}
            onBack={() => controller.goToDashboard()}
            onAddTransaction={handleAddTransaction}
            onEditAsset={handleEditAsset}
            onDeleteAsset={handleDeleteAsset}
          />
        ) : (
          // Dashboard Page
          <DashboardView 
            summary={summary}
            config={config}
            activeChartAssetId={activeChartAssetId}
            onAddAsset={handleAddAsset}
            onOpenSettings={() => controller.openSettingsModal()}
            onAssetClick={handleAssetClick}
            onAddTransaction={handleAddTransaction}
            onEditAsset={handleEditAsset}
            onDeleteAsset={handleDeleteAsset}
            onClearChartAsset={() => controller.clearActiveChartAsset()}
          />
        )}
      </div>

      {/* External Dependencies */}
      <link 
        rel="stylesheet" 
        href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.2.0/css/all.min.css" 
        crossOrigin="anonymous" 
        referrerPolicy="no-referrer" 
      />
    </div>
  );
}

// Separate Page Components for better organization
const DashboardView = ({ 
  summary, 
  config, 
  activeChartAssetId,
  onAddAsset, 
  onOpenSettings,
  onAssetClick,
  onAddTransaction,
  onEditAsset,
  onDeleteAsset,
  onClearChartAsset
}) => (
  <>
    <header className="flex flex-wrap justify-between items-center mb-6 gap-4">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Investment Dashboard</h1>
        <p className="text-gray-500">Your personal finance overview.</p>
      </div>
      <div className="flex items-center gap-4">
        <button 
          onClick={onOpenSettings} 
          className="text-gray-500 hover:text-blue-600 focus:outline-none"
        >
          <i className="fas fa-cog fa-lg"></i>
        </button>
        <button 
          onClick={onAddAsset} 
          className="btn btn-primary flex items-center gap-2"
        >
          <i className="fas fa-plus"></i>
          <span>Add Asset</span>
        </button>
      </div>
    </header>
    
    <main className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        {/* Chart Component would go here */}
        <div className="bg-white p-4 rounded-lg shadow">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold">Performance History</h2>
            {activeChartAssetId && (
              <button 
                onClick={onClearChartAsset} 
                className="text-sm text-blue-600 hover:underline"
              >
                Show Overall Portfolio
              </button>
            )}
          </div>
          <div className="h-64 flex items-center justify-center text-gray-500">
            Chart Component (Chart.js integration)
          </div>
        </div>
        
        <TransactionLog
          transactions={summary.transactions}
          loading={false}
          currency={config.currency}
        />
      </div>
      
      <div className="lg:col-span-1 space-y-6">
        <StatCard title="Total Portfolio Value">
          <p className="text-4xl font-bold text-blue-600">
            {ConfigModel.formatCurrency(summary.totalValue, config.currency)}
          </p>
        </StatCard>
        
        {/* Distribution Chart would go here */}
        <div className="bg-white p-4 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">Asset Distribution</h2>
          <div className="h-64 flex items-center justify-center text-gray-500">
            Distribution Chart (Chart.js integration)
          </div>
        </div>
        
        <AssetList
          assets={summary.assets}
          loading={false}
          selectedAssetId={null}
          activeChartAssetId={activeChartAssetId}
          currency={config.currency}
          onAssetClick={onAssetClick}
          onAddTransaction={onAddTransaction}
          onEditAsset={onEditAsset}
          onDeleteAsset={onDeleteAsset}
        />
      </div>
    </main>
  </>
);

const AssetDetailView = ({ 
  assetId, 
  summary, 
  config,
  onBack,
  onAddTransaction,
  onEditAsset,
  onDeleteAsset
}) => {
  const asset = summary.assets.find(a => a.id === assetId);
  
  if (!asset) {
    onBack();
    return null;
  }

  const isInactive = AssetModel.isInactive(asset);
  const isDeleted = AssetModel.isDeleted(asset);

  return (
    <div>
      <header className="flex flex-wrap justify-between items-center mb-6 gap-4">
        <div>
          <button onClick={onBack} className="btn btn-secondary mb-4 flex items-center gap-2">
            <i className="fas fa-arrow-left"></i> Back to Dashboard
          </button>
          <div className="flex items-center gap-4">
            <i className={`fas ${AssetModel.getAssetIcon(asset.type)} text-3xl text-blue-600 w-8 text-center`}></i>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{asset.name}</h1>
              <p className="text-gray-500">{asset.type}</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => onAddTransaction(asset.id)} 
            className="btn btn-primary flex items-center gap-2" 
            disabled={isInactive}
          >
            <i className="fas fa-plus"></i><span>Add Transaction</span>
          </button>
          <button 
            onClick={() => onEditAsset(asset)} 
            className="btn btn-secondary flex items-center gap-2" 
            disabled={isDeleted}
          >
            <i className="fas fa-edit"></i><span>Edit</span>
          </button>
          <button 
            onClick={() => onDeleteAsset(asset.id)} 
            className="btn btn-danger flex items-center gap-2" 
            disabled={isDeleted}
          >
            <i className="fas fa-trash"></i><span>Delete</span>
          </button>
        </div>
      </header>
      
      <main className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-6">
          <StatCard title="Current Value">
            <p className={`text-4xl font-bold ${isInactive ? 'text-gray-500' : 'text-blue-600'}`}>
              {ConfigModel.formatCurrency(asset.currentValue, config.currency)}
            </p>
            {isInactive && (
              <p className="text-xs text-amber-600 mt-1">
                This asset is inactive and not included in portfolio totals.
              </p>
            )}
          </StatCard>
          
          <div className="bg-white p-4 rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-4">Details</h2>
            <div className="space-y-2 text-gray-700">
              <p><span className="font-semibold">Created On:</span> {new Date(asset.createdAt).toLocaleDateString()}</p>
              {/* Asset metadata details would be rendered here */}
            </div>
          </div>
        </div>
        
        <div className="lg:col-span-2 space-y-6">
          {/* Asset-specific chart would go here */}
          <div className="bg-white p-4 rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-4">Performance History</h2>
            <div className="h-64 flex items-center justify-center text-gray-500">
              Asset Chart Component
            </div>
          </div>
          
          <TransactionLog
            transactions={summary.transactions}
            loading={false}
            currency={config.currency}
            forAssetId={assetId}
          />
        </div>
      </main>
    </div>
  );
};

export default App;
