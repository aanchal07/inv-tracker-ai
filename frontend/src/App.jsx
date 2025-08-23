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
import CalculationService from './models/CalculationService.js';

// Views
import StatCard from './views/components/StatCard.jsx';
import Modal from './views/components/Modal.jsx';
import AssetList from './views/components/AssetList.jsx';
import TransactionLog from './views/components/TransactionLog.jsx';
import ChartComponent from './views/components/ChartComponent.jsx';
import DistributionChart from './views/components/DistributionChart.jsx';
import CapitalGainsPage from './views/pages/CapitalGainsPage.jsx';
import BulkImportPage from './views/pages/BulkImportPage.jsx';
import BankAccountImportPage from './views/pages/BankAccountImportPage.jsx';
import StockImportPage from './views/pages/StockImportPage.jsx';
import AssetGroupsPage from './views/pages/AssetGroupsPage.jsx';
import ClearDataModal from './views/components/ClearDataModal.jsx';
import Sidebar from './views/components/Sidebar.jsx';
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
    confirmMessage,
    
    // Navigation state
    selectedAssetId,
    activeChartAssetId,
    
    // Controller instance
    controller
  } = useAppController();

  // View state management
  const [currentView, setCurrentView] = React.useState('dashboard'); // 'dashboard', 'capital-gains', 'asset-groups', 'bulk-import', 'bank-account-import', 'stock-import', 'asset-detail'
  const [isClearDataModalOpen, setIsClearDataModalOpen] = React.useState(false);
  
  // Sidebar state
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  
  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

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

  const handleDeleteAssetPermanent = (assetId) => {
    const deleteAction = async () => {
      try {
        const result = await AssetModel.deletePermanent(assetId);
        console.log(`Permanently deleted asset: ${result.assetName}, removed ${result.deletedTransactions} transactions`);
        controller.goToDashboard(); // Go back to dashboard after deleting
        await controller.refreshData();
      } catch (error) {
        controller.handleError(error);
      }
    };
    
    controller.openConfirmModal(deleteAction, 'This will PERMANENTLY delete the asset and ALL its transactions. This action cannot be undone!');
  };

  const handleAddTransaction = (assetId) => {
    controller.openTransactionModal(assetId);
  };

  const handleDeleteTransaction = (transactionId) => {
    const deleteAction = async () => {
      try {
        const result = await TransactionModel.delete(transactionId);
        console.log(`Transaction deleted successfully: ${result.message}`);
        await controller.refreshData();
      } catch (error) {
        controller.handleError(error);
      }
    };
    
    controller.openConfirmModal(deleteAction, 'This will permanently delete the transaction and reverse its effect on the asset value. This action cannot be undone!');
  };

  // Handle bulk import completion
  const handleImportComplete = async (importResult) => {
    console.log('Bulk import completed:', importResult);
    await controller.refreshData(); // Refresh data to show new assets
  };

  // Handle clear data modal
  const handleOpenClearDataModal = () => {
    setIsClearDataModalOpen(true);
  };

  const handleCloseClearDataModal = () => {
    setIsClearDataModalOpen(false);
  };

  const handleDataCleared = async (result) => {
    console.log('Data cleared successfully:', result);
    await controller.refreshData(); // Refresh data to show empty state
  };

  const handleBankAccountImportComplete = async (result) => {
    console.log('Bank account import completed successfully:', result);
    await controller.refreshData(); // Refresh data to show imported accounts
  };

  const handleStockImportComplete = async (result) => {
    console.log('Stock import completed successfully:', result);
    await controller.refreshData(); // Refresh data to show imported stocks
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
      {/* Sidebar Navigation */}
      <Sidebar 
        isOpen={sidebarOpen}
        onToggle={toggleSidebar}
        currentView={currentView}
        onNavigateToDashboard={() => setCurrentView('dashboard')}
        onNavigateToCapitalGains={() => setCurrentView('capital-gains')}
        onNavigateToAssetGroups={() => setCurrentView('asset-groups')}
        onNavigateToImport={() => setCurrentView('bulk-import')}
        onNavigateToBankAccountImport={() => setCurrentView('bank-account-import')}
        onNavigateToStockImport={() => setCurrentView('stock-import')}
        onOpenAddAssetModal={handleAddAsset}
        onOpenSettingsModal={() => controller.openSettingsModal()}
        onOpenClearDataModal={handleOpenClearDataModal}
      />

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
        .btn:hover:not(.btn-disabled) { filter: brightness(1.1); }
        .btn-primary { background-color: #2563eb; }
        .btn-secondary { background-color: #6b7280; color: white; }
        .btn-danger { background-color: #dc2626; }
        .btn-disabled { background-color: #d1d5db; color: #6b7280; cursor: not-allowed; }
      `}</style>

      {/* Main Content */}
      <div className="p-4 md:p-6 lg:p-8">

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
            <p className="text-gray-600 mb-6">
              {confirmMessage || 'This action cannot be undone.'}
            </p>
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

        <ClearDataModal
          isOpen={isClearDataModalOpen}
          onClose={handleCloseClearDataModal}
          onDataCleared={handleDataCleared}
        />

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
            onDeleteAssetPermanent={handleDeleteAssetPermanent}
            onDeleteTransaction={handleDeleteTransaction}
            onToggleSidebar={toggleSidebar}
          />
        ) : currentView === 'capital-gains' ? (
          // Capital Gains Page
          <CapitalGainsPage 
            summary={summary}
            config={config}
            onBack={() => setCurrentView('dashboard')}
            onToggleSidebar={toggleSidebar}
          />
        ) : currentView === 'asset-groups' ? (
          // Asset Groups Page
          <AssetGroupsPage 
            summary={summary}
            config={config}
            onBack={() => setCurrentView('dashboard')}
            onToggleSidebar={toggleSidebar}
            onAssetClick={handleAssetClick}
            onEditAsset={handleEditAsset}
            onDeleteAsset={handleDeleteAsset}
            onAddTransaction={handleAddTransaction}
          />
        ) : currentView === 'bulk-import' ? (
          // Bulk Import Page
          <BulkImportPage 
            onBack={() => setCurrentView('dashboard')}
            onImportComplete={handleImportComplete}
            onToggleSidebar={toggleSidebar}
          />
        ) : currentView === 'bank-account-import' ? (
          // Bank Account Import Page
          <BankAccountImportPage 
            onNavigateBack={() => setCurrentView('dashboard')}
            onImportComplete={handleBankAccountImportComplete}
            onToggleSidebar={toggleSidebar}
          />
        ) : currentView === 'stock-import' ? (
          // Stock Import Page
          <StockImportPage 
            onNavigateBack={() => setCurrentView('dashboard')}
            onImportComplete={handleStockImportComplete}
            onToggleSidebar={toggleSidebar}
          />
        ) : (
          // Dashboard Page
          <DashboardView 
            summary={summary}
            config={config}
            activeChartAssetId={activeChartAssetId}
            onAssetClick={handleAssetClick}
            onAddTransaction={handleAddTransaction}
            onEditAsset={handleEditAsset}
            onDeleteAsset={handleDeleteAsset}
            onDeleteAssetPermanent={handleDeleteAssetPermanent}
            onDeleteTransaction={handleDeleteTransaction}
            onClearChartAsset={() => controller.clearActiveChartAsset()}
            onToggleSidebar={toggleSidebar}
          />
        )}
      </div>
    </div>
  );
}

// Separate Page Components for better organization
const DashboardView = ({ 
  summary, 
  config, 
  activeChartAssetId,
  onAssetClick,
  onAddTransaction,
  onEditAsset,
  onDeleteAsset,
  onDeleteAssetPermanent,
  onDeleteTransaction,
  onClearChartAsset,
  onToggleSidebar
}) => (
  <>
    {/* Header */}
    <header className="mb-6">
      <div className="flex items-center gap-4">
        <button
          onClick={onToggleSidebar}
          className="p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
          aria-label="Open navigation menu"
        >
          <svg 
            width="24" 
            height="24" 
            viewBox="0 0 24 24" 
            fill="none" 
            stroke="currentColor" 
            strokeWidth="2"
            className="w-6 h-6"
          >
            <line x1="3" y1="6" x2="21" y2="6"></line>
            <line x1="3" y1="12" x2="21" y2="12"></line>
            <line x1="3" y1="18" x2="21" y2="18"></line>
          </svg>
        </button>
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Investment Dashboard</h1>
          <p className="text-gray-500">Your personal finance overview.</p>
        </div>
      </div>
    </header>
    
    <main className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        <ChartComponent
          activeChartAssetId={activeChartAssetId}
          assets={summary.assets}
          currency={config.currency}
          onClearChartAsset={onClearChartAsset}
        />
        
        <TransactionLog
          transactions={summary.transactions}
          loading={false}
          currency={config.currency}
          onDeleteTransaction={onDeleteTransaction}
        />
      </div>
      
      <div className="lg:col-span-1 space-y-6">
        <StatCard title="Total Portfolio Value">
          <p className="text-4xl font-bold text-blue-600">
            {ConfigModel.formatCurrency(summary.totalValue, config.currency)}
          </p>
        </StatCard>
        
        <DistributionChart 
          data={summary.distribution} 
          currency={config.currency} 
        />
        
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
          onDeleteAssetPermanent={onDeleteAssetPermanent}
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
  onDeleteAsset,
  onDeleteAssetPermanent,
  onDeleteTransaction,
  onToggleSidebar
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
          <div className="flex items-center gap-2 mb-4">
            <button
              onClick={onToggleSidebar}
              className="p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
              aria-label="Open navigation menu"
            >
              <svg 
                width="24" 
                height="24" 
                viewBox="0 0 24 24" 
                fill="none" 
                stroke="currentColor" 
                strokeWidth="2"
                className="w-6 h-6"
              >
                <line x1="3" y1="6" x2="21" y2="6"></line>
                <line x1="3" y1="12" x2="21" y2="12"></line>
                <line x1="3" y1="18" x2="21" y2="18"></line>
              </svg>
            </button>
            <button onClick={onBack} className="btn btn-secondary flex items-center gap-2">
              <i className="fas fa-arrow-left"></i> Back to Dashboard
            </button>
          </div>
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
          <button 
            onClick={() => onDeleteAssetPermanent(asset.id)} 
            className="btn bg-red-800 hover:bg-red-900 text-white flex items-center gap-2" 
            title="Permanently delete asset and all transactions"
          >
            <i className="fas fa-trash-alt"></i><span>Delete Forever</span>
          </button>
        </div>
      </header>
      
      <main className="space-y-6">
        {/* 1. Current Value - Full Width */}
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

        {/* 2. Details and Performance History - Side by Side */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Details Section */}
          <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-4">Details</h2>
            <div className="space-y-2 text-gray-700">
              <p><span className="font-semibold">Created On:</span> {new Date(asset.createdAt).toLocaleDateString()}</p>
              
              {/* Display metadata for all asset types */}
              {Object.entries(asset.metadata || {}).map(([key, value]) => {
                if (!value) return null;
                const keyName = key.replace(/([A-Z])/g, ' $1').replace(/^./, (str) => str.toUpperCase());
                return (
                  <p key={key}>
                    <span className="font-semibold">{keyName}:</span> {value}
                  </p>
                );
              })}

              {/* Fixed Deposit specific calculations */}
              {asset.type === 'Fixed Deposit' && asset.metadata?.interestRate && asset.metadata?.maturityDate && (
                <FDDetailsSection asset={asset} currency={config.currency} transactions={summary.transactions} />
              )}
            </div>
          </div>

          {/* Performance History */}
          <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-4">Performance History</h2>
            <ChartComponent
              forAssetId={assetId}
              assets={summary.assets}
              currency={config.currency}
            />
          </div>
        </div>

        {/* 3. Quarterly Breakdown and Transaction Log - Side by Side (FD only) */}
        {asset.type === 'Fixed Deposit' && asset.metadata?.interestRate && asset.metadata?.maturityDate ? (
          <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
            {/* Quarterly Breakdown - Takes more space */}
            <div className="xl:col-span-3">
              <QuarterlyBreakdownTable 
                asset={asset} 
                currency={config.currency} 
                transactions={summary.transactions} 
              />
            </div>
            
            {/* Transaction Log - Takes less space */}
            <div className="xl:col-span-2">
              <div className="bg-white p-6 rounded-lg shadow">
                <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                  <i className="fas fa-list text-blue-600"></i>
                  Transaction Log
                </h2>
                <TransactionLog
                  transactions={summary.transactions}
                  loading={false}
                  currency={config.currency}
                  forAssetId={assetId}
                  onDeleteTransaction={onDeleteTransaction}
                />
              </div>
            </div>
          </div>
        ) : (
          /* Transaction Log Full Width for other asset types */
          <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
              <i className="fas fa-list text-blue-600"></i>
              Transaction Log
            </h2>
            <TransactionLog
              transactions={summary.transactions}
              loading={false}
              currency={config.currency}
              forAssetId={assetId}
              onDeleteTransaction={onDeleteTransaction}
            />
          </div>
        )}
      </main>
    </div>
  );
};

// Quarterly Interest Breakdown Component
const QuarterlyBreakdownTable = ({ asset, currency, transactions }) => {
  // Find the initial transaction to get the principal amount
  const initialTransaction = transactions
    .filter(tx => tx.assetId === asset.id && tx.type === 'Credit')
    .sort((a, b) => new Date(a.date) - new Date(b.date))[0];

  if (!initialTransaction) return null;

  const principal = initialTransaction.amount;
  const interestRate = parseFloat(asset.metadata.interestRate);
  const startDate = new Date(asset.createdAt);
  const maturityDate = new Date(asset.metadata.maturityDate);

  // Calculate quarterly interest breakdown
  const quarterlyBreakdown = CalculationService.calculateQuarterlyInterest(
    principal, interestRate, startDate, maturityDate
  );

  const currentQuarter = CalculationService.getCurrentQuarter();

  if (quarterlyBreakdown.length === 0) return null;

  return (
    <div className="bg-white p-6 rounded-lg shadow">
      <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
        <i className="fas fa-chart-line text-blue-600"></i>
        Quarterly Interest Breakdown
      </h2>
      <p className="text-sm text-gray-600 mb-4">Financial Year: April 1st - March 31st</p>
      
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-3 py-2 text-left font-medium text-gray-700">Quarter</th>
              <th className="px-3 py-2 text-left font-medium text-gray-700">Period</th>
              <th className="px-3 py-2 text-left font-medium text-gray-700">Days</th>
              <th className="px-3 py-2 text-right font-medium text-gray-700">Principal</th>
              <th className="px-3 py-2 text-right font-medium text-gray-700">Interest Earned</th>
              <th className="px-3 py-2 text-right font-medium text-gray-700">Total Interest</th>
              <th className="px-3 py-2 text-right font-medium text-gray-700">Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {quarterlyBreakdown.map((quarter, index) => {
              const isCurrentQuarter = quarter.quarter === currentQuarter.name && 
                quarter.year === new Date().getFullYear() - (new Date().getMonth() < 3 ? 1 : 0);
              
              return (
                <tr key={index} className={isCurrentQuarter ? 'bg-yellow-50' : 'hover:bg-gray-50'}>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">FY{quarter.year}-{quarter.year + 1} {quarter.quarter}</span>
                      {isCurrentQuarter && <span className="text-xs bg-yellow-200 text-yellow-800 px-1 rounded">Current</span>}
                    </div>
                    <div className="text-xs text-gray-500">{quarter.label}</div>
                  </td>
                  <td className="px-3 py-2 text-xs text-gray-600">{quarter.period}</td>
                  <td className="px-3 py-2 text-center">{quarter.days}</td>
                  <td className="px-3 py-2 text-right font-mono text-sm">
                    {ConfigModel.formatCurrency(quarter.principal, currency)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-sm text-green-600">
                    +{ConfigModel.formatCurrency(quarter.interestEarned, currency)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-sm font-medium">
                    {ConfigModel.formatCurrency(quarter.totalInterestToDate, currency)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-sm font-bold">
                    {ConfigModel.formatCurrency(quarter.currentValue, currency)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      
      <div className="mt-4 text-xs text-gray-500 space-y-1">
        <p>• Interest calculated based on {parseFloat(asset.metadata.interestRate)}% annual rate compounded quarterly</p>
        <p>• Current quarter is highlighted in yellow</p>
        <p>• Financial year runs from April 1st to March 31st</p>
      </div>
    </div>
  );
};

// Fixed Deposit Details Component
const FDDetailsSection = ({ asset, currency, transactions }) => {
  // Find the initial transaction to get the principal amount
  const initialTransaction = transactions
    .filter(tx => tx.assetId === asset.id && tx.type === 'Credit')
    .sort((a, b) => new Date(a.date) - new Date(b.date))[0];

  if (!initialTransaction) return null;

  const principal = initialTransaction.amount;
  const interestRate = parseFloat(asset.metadata.interestRate);
  const startDate = new Date(asset.createdAt);
  const maturityDate = new Date(asset.metadata.maturityDate);

  // Calculate maturity amount
  const maturityAmount = CalculationService.calculateFixedDepositMaturity(
    principal, interestRate, startDate, maturityDate
  );

  // Calculate quarterly interest breakdown
  const quarterlyBreakdown = CalculationService.calculateQuarterlyInterest(
    principal, interestRate, startDate, maturityDate
  );

  const totalInterestEarned = maturityAmount ? maturityAmount - principal : 0;
  const currentQuarter = CalculationService.getCurrentQuarter();

  return (
    <div className="mt-6 space-y-4">
      {/* Maturity Information */}
      <div className="border-t border-gray-100 pt-4">
        <h3 className="text-lg font-semibold text-gray-800 mb-3">Fixed Deposit Analysis</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div className="bg-blue-50 p-3 rounded-lg">
            <p className="text-sm text-blue-600 font-medium">Computed Maturity Value</p>
            <p className="text-xl font-bold text-blue-800">
              {maturityAmount ? ConfigModel.formatCurrency(maturityAmount, currency) : 'N/A'}
            </p>
          </div>
          
          <div className="bg-green-50 p-3 rounded-lg">
            <p className="text-sm text-green-600 font-medium">Total Interest Earned</p>
            <p className="text-xl font-bold text-green-800">
              {ConfigModel.formatCurrency(totalInterestEarned, currency)}
            </p>
          </div>
        </div>

        <div className="text-sm text-gray-600 mb-4">
          <p><span className="font-medium">Investment Period:</span> {Math.round((maturityDate - startDate) / (1000 * 60 * 60 * 24))} days</p>
          <p><span className="font-medium">Annual ROI:</span> {interestRate}% compounded annually</p>
          <p><span className="font-medium">Current Quarter:</span> {currentQuarter.name} ({currentQuarter.label})</p>
        </div>
      </div>


    </div>
  );
};

export default App;
