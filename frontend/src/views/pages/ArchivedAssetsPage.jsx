/**
 * ArchivedAssetsPage - View and manage closed/deleted assets
 * Shows matured FDs, sold stocks, closed accounts, and soft-deleted assets
 */

import React, { useState, useEffect } from 'react';
import AssetModel from '../../models/AssetModel.js';
import ConfigModel from '../../models/ConfigModel.js';

const ArchivedAssetsPage = ({ 
  config, 
  onBack, 
  onToggleSidebar,
  onRefresh 
}) => {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all'); // 'all', 'closed', 'deleted'
  const [actionInProgress, setActionInProgress] = useState(null);

  useEffect(() => {
    loadInactiveAssets();
  }, []);

  const loadInactiveAssets = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await AssetModel.getAllInactive();
      setAssets(data || []);
    } catch (err) {
      setError(err.message || 'Failed to load archived assets');
      console.error('Error loading archived assets:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async (assetId) => {
    setActionInProgress(assetId);
    try {
      await AssetModel.restore(assetId);
      await loadInactiveAssets();
      if (onRefresh) onRefresh();
    } catch (err) {
      setError(err.message || 'Failed to restore asset');
    } finally {
      setActionInProgress(null);
    }
  };

  const handlePermanentDelete = async (assetId, assetName) => {
    if (!window.confirm(`Are you sure you want to PERMANENTLY delete "${assetName}"? This will delete all snapshots and cannot be undone.`)) {
      return;
    }
    
    setActionInProgress(assetId);
    try {
      await AssetModel.deletePermanent(assetId);
      await loadInactiveAssets();
      if (onRefresh) onRefresh();
    } catch (err) {
      setError(err.message || 'Failed to permanently delete asset');
    } finally {
      setActionInProgress(null);
    }
  };

  const filteredAssets = assets.filter(asset => {
    if (filter === 'all') return true;
    if (filter === 'closed') return AssetModel.isClosed(asset) && !AssetModel.isDeleted(asset);
    if (filter === 'deleted') return AssetModel.isDeleted(asset);
    return true;
  });

  const closedCount = assets.filter(a => AssetModel.isClosed(a) && !AssetModel.isDeleted(a)).length;
  const deletedCount = assets.filter(a => AssetModel.isDeleted(a)).length;

  const getStatusBadge = (asset) => {
    if (AssetModel.isDeleted(asset)) {
      return (
        <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full">
          <i className="fas fa-trash-alt mr-1"></i>Deleted
        </span>
      );
    }
    if (AssetModel.isClosed(asset)) {
      return (
        <span className="text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded-full">
          <i className="fas fa-lock mr-1"></i>Closed
        </span>
      );
    }
    return null;
  };

  const renderFDDetails = (asset) => {
    if (asset.type !== 'Fixed Deposit') return null;
    
    const meta = asset.metadata || {};
    return (
      <div className="mt-2 text-xs text-gray-500 space-y-1">
        {meta.principal && (
          <p>Principal: {ConfigModel.formatCurrency(meta.principal, config.currency)}</p>
        )}
        {meta.interestRate && (
          <p>Interest Rate: {meta.interestRate}%</p>
        )}
        {meta.actualReceived && (
          <p className="text-green-600">
            <i className="fas fa-check-circle mr-1"></i>
            Received: {ConfigModel.formatCurrency(meta.actualReceived, config.currency)}
          </p>
        )}
        {meta.tdsDeducted && (
          <p className="text-amber-600">
            <i className="fas fa-receipt mr-1"></i>
            TDS Deducted: {ConfigModel.formatCurrency(meta.tdsDeducted, config.currency)}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-4">
            <button
              onClick={onToggleSidebar}
              className="p-2 hover:bg-gray-100 rounded-md transition-colors md:hidden"
              title="Open Menu"
            >
              <i className="fas fa-bars text-gray-600"></i>
            </button>
            <button
              onClick={onBack}
              className="p-2 hover:bg-gray-100 rounded-md transition-colors"
              title="Back to Dashboard"
            >
              <i className="fas fa-arrow-left text-gray-600"></i>
            </button>
            <div>
              <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <i className="fas fa-archive text-gray-500"></i>
                Archived Assets
              </h1>
              <p className="text-sm text-gray-600">
                View closed and deleted assets
              </p>
            </div>
          </div>
          
          <button
            onClick={loadInactiveAssets}
            className="p-2 hover:bg-gray-100 rounded-md transition-colors"
            title="Refresh"
          >
            <i className={`fas fa-sync-alt text-gray-600 ${loading ? 'animate-spin' : ''}`}></i>
          </button>
        </div>
      </header>

      <div className="p-4 md:p-6 lg:p-8">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div 
            className={`bg-white p-4 rounded-lg shadow-sm border-2 cursor-pointer transition-colors ${
              filter === 'all' ? 'border-blue-500' : 'border-gray-200 hover:border-blue-300'
            }`}
            onClick={() => setFilter('all')}
          >
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <i className="fas fa-archive text-blue-600"></i>
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{assets.length}</p>
                <p className="text-sm text-gray-600">Total Archived</p>
              </div>
            </div>
          </div>
          
          <div 
            className={`bg-white p-4 rounded-lg shadow-sm border-2 cursor-pointer transition-colors ${
              filter === 'closed' ? 'border-amber-500' : 'border-gray-200 hover:border-amber-300'
            }`}
            onClick={() => setFilter('closed')}
          >
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-100 rounded-lg">
                <i className="fas fa-lock text-amber-600"></i>
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{closedCount}</p>
                <p className="text-sm text-gray-600">Closed Assets</p>
              </div>
            </div>
          </div>
          
          <div 
            className={`bg-white p-4 rounded-lg shadow-sm border-2 cursor-pointer transition-colors ${
              filter === 'deleted' ? 'border-red-500' : 'border-gray-200 hover:border-red-300'
            }`}
            onClick={() => setFilter('deleted')}
          >
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-100 rounded-lg">
                <i className="fas fa-trash-alt text-red-600"></i>
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{deletedCount}</p>
                <p className="text-sm text-gray-600">Deleted Assets</p>
              </div>
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <div className="flex items-center gap-2 text-red-700">
              <i className="fas fa-exclamation-triangle"></i>
              <span>{error}</span>
              <button 
                onClick={() => setError(null)}
                className="ml-auto text-red-500 hover:text-red-700"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>
          </div>
        )}

        {/* Assets List */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="p-4 border-b border-gray-200">
            <h2 className="font-semibold text-gray-900">
              {filter === 'all' && 'All Archived Assets'}
              {filter === 'closed' && 'Closed Assets'}
              {filter === 'deleted' && 'Deleted Assets'}
              <span className="text-gray-500 font-normal ml-2">({filteredAssets.length})</span>
            </h2>
          </div>

          {loading ? (
            <div className="p-8 text-center text-gray-500">
              <i className="fas fa-spinner fa-spin text-2xl mb-2"></i>
              <p>Loading archived assets...</p>
            </div>
          ) : filteredAssets.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              <i className="fas fa-inbox text-4xl mb-3 text-gray-300"></i>
              <p className="font-medium">No archived assets found</p>
              <p className="text-sm mt-1">
                {filter === 'all' && 'Assets that are closed or deleted will appear here.'}
                {filter === 'closed' && 'No closed assets. Matured FDs and sold investments will appear here.'}
                {filter === 'deleted' && 'No deleted assets. Soft-deleted assets can be restored from here.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {filteredAssets.map(asset => (
                <div 
                  key={asset.id}
                  className="p-4 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-4">
                      <div className={`p-2 rounded-lg ${
                        AssetModel.isDeleted(asset) ? 'bg-red-100' : 'bg-gray-100'
                      }`}>
                        <i className={`fas ${AssetModel.getAssetIcon(asset.type)} text-lg ${
                          AssetModel.isDeleted(asset) ? 'text-red-500' : 'text-gray-500'
                        }`}></i>
                      </div>
                      
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-gray-900">{asset.name}</h3>
                          {getStatusBadge(asset)}
                        </div>
                        <p className="text-sm text-gray-500">{asset.type}</p>
                        
                        {renderFDDetails(asset)}
                        
                        {asset.createdAt && (
                          <p className="text-xs text-gray-400 mt-2">
                            Created: {new Date(asset.createdAt).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex flex-col items-end gap-2">
                      <p className="font-bold text-lg text-gray-700">
                        {ConfigModel.formatCurrency(asset.currentValue || 0, config.currency)}
                      </p>
                      <p className="text-xs text-gray-500">Last recorded value</p>
                      
                      <div className="flex items-center gap-2 mt-2">
                        {AssetModel.isDeleted(asset) && (
                          <button
                            onClick={() => handleRestore(asset.id)}
                            disabled={actionInProgress === asset.id}
                            className="px-3 py-1 text-sm bg-green-100 text-green-700 rounded-md hover:bg-green-200 transition-colors disabled:opacity-50"
                            title="Restore this asset"
                          >
                            {actionInProgress === asset.id ? (
                              <i className="fas fa-spinner fa-spin"></i>
                            ) : (
                              <>
                                <i className="fas fa-undo mr-1"></i>
                                Restore
                              </>
                            )}
                          </button>
                        )}
                        
                        <button
                          onClick={() => handlePermanentDelete(asset.id, asset.name)}
                          disabled={actionInProgress === asset.id}
                          className="px-3 py-1 text-sm bg-red-100 text-red-700 rounded-md hover:bg-red-200 transition-colors disabled:opacity-50"
                          title="Permanently delete this asset"
                        >
                          {actionInProgress === asset.id ? (
                            <i className="fas fa-spinner fa-spin"></i>
                          ) : (
                            <>
                              <i className="fas fa-trash-alt mr-1"></i>
                              Delete Forever
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Info Box */}
        <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <i className="fas fa-info-circle text-blue-500 mt-0.5"></i>
            <div className="text-sm text-blue-800">
              <p className="font-medium mb-1">About Archived Assets</p>
              <ul className="list-disc list-inside space-y-1 text-blue-700">
                <li><strong>Closed</strong> assets are completed investments (matured FDs, sold stocks) - they cannot be restored but are kept for historical records.</li>
                <li><strong>Deleted</strong> assets are soft-deleted and can be restored to active status.</li>
                <li><strong>Delete Forever</strong> permanently removes the asset and all its value history - this cannot be undone.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ArchivedAssetsPage;

