/**
 * SnapshotHistory Component - Displays value snapshot history for an asset
 * Shows type-specific details for each snapshot
 */

import React, { useState, useEffect } from 'react';
import SnapshotModel from '../../models/SnapshotModel.js';
import ConfigModel from '../../models/ConfigModel.js';

const SnapshotHistory = ({ 
  assetId,
  assetType,
  currency = 'INR',
  maxSnapshots = 50,
  onRefresh = null
}) => {
  const [snapshots, setSnapshots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (assetId) {
      loadSnapshots();
    }
  }, [assetId]);

  const loadSnapshots = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await SnapshotModel.getHistory(assetId);
      setSnapshots(data || []);
    } catch (err) {
      setError(err.message || 'Failed to load snapshot history');
      console.error('Error loading snapshots:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (value) => {
    return ConfigModel.formatCurrency(value, currency);
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getSnapshotIcon = () => {
    switch (assetType) {
      case 'Stock':
        return 'fa-chart-line text-blue-500';
      case 'Mutual Fund':
        return 'fa-layer-group text-purple-500';
      case 'Bank Account':
      case 'Bank':
        return 'fa-building-columns text-green-500';
      case 'Fixed Deposit':
        return 'fa-piggy-bank text-amber-500';
      default:
        return 'fa-clock text-gray-500';
    }
  };

  const renderSnapshotDetails = (snapshot) => {
    switch (assetType) {
      case 'Stock':
        return (
          <div className="text-xs text-gray-500 mt-1">
            {snapshot.quantity && (
              <span className="mr-3">
                <i className="fas fa-cubes mr-1"></i>
                {parseFloat(snapshot.quantity).toLocaleString('en-IN', { maximumFractionDigits: 4 })} shares
              </span>
            )}
            {snapshot.unitPriceUsd && (
              <span className="mr-3">
                <i className="fas fa-dollar-sign mr-1"></i>
                ${parseFloat(snapshot.unitPriceUsd).toFixed(2)}
              </span>
            )}
            {snapshot.exchangeRate && (
              <span>
                <i className="fas fa-exchange-alt mr-1"></i>
                ₹{parseFloat(snapshot.exchangeRate).toFixed(2)}/USD
              </span>
            )}
          </div>
        );
      
      case 'Mutual Fund':
        return (
          <div className="text-xs text-gray-500 mt-1">
            {snapshot.units && (
              <span className="mr-3">
                <i className="fas fa-cubes mr-1"></i>
                {parseFloat(snapshot.units).toLocaleString('en-IN', { maximumFractionDigits: 4 })} units
              </span>
            )}
            {snapshot.navInr && (
              <span>
                <i className="fas fa-rupee-sign mr-1"></i>
                NAV: ₹{parseFloat(snapshot.navInr).toFixed(2)}
              </span>
            )}
          </div>
        );
      
      case 'Bank Account':
      case 'Bank':
        return (
          <div className="text-xs text-gray-500 mt-1">
            {snapshot.balance !== null && snapshot.balance !== undefined && (
              <span className="mr-3">
                <i className="fas fa-wallet mr-1"></i>
                Balance: {formatCurrency(snapshot.balance)}
              </span>
            )}
            {snapshot.externalCashFlow && snapshot.externalCashFlow !== 0 && (
              <span className={snapshot.externalCashFlow > 0 ? 'text-green-600' : 'text-red-600'}>
                <i className={`fas ${snapshot.externalCashFlow > 0 ? 'fa-arrow-down' : 'fa-arrow-up'} mr-1`}></i>
                {snapshot.externalCashFlow > 0 ? 'Deposit' : 'Withdrawal'}: {formatCurrency(Math.abs(snapshot.externalCashFlow))}
              </span>
            )}
          </div>
        );
      
      case 'Fixed Deposit':
        return (
          <div className="text-xs text-gray-500 mt-1">
            {snapshot.fdCurrentValue && (
              <span>
                <i className="fas fa-calculator mr-1"></i>
                Accrued Value: {formatCurrency(snapshot.fdCurrentValue)}
              </span>
            )}
          </div>
        );
      
      default:
        return null;
    }
  };

  const calculateChange = (currentSnapshot, index) => {
    if (index >= snapshots.length - 1) return null;
    
    const previousSnapshot = snapshots[index + 1];
    if (!previousSnapshot || !currentSnapshot.valueInr || !previousSnapshot.valueInr) return null;
    
    const change = currentSnapshot.valueInr - previousSnapshot.valueInr;
    const percentChange = (change / previousSnapshot.valueInr) * 100;
    
    return { change, percentChange };
  };

  if (loading) {
    return (
      <div className="bg-white p-4 rounded-lg shadow">
        <h2 className="text-xl font-semibold mb-4">Value History</h2>
        <div className="flex items-center justify-center h-32 text-gray-500">
          <i className="fas fa-spinner fa-spin mr-2"></i>
          Loading snapshots...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white p-4 rounded-lg shadow">
        <h2 className="text-xl font-semibold mb-4">Value History</h2>
        <div className="bg-red-50 p-3 rounded-lg text-red-700 text-sm">
          <i className="fas fa-exclamation-triangle mr-2"></i>
          {error}
          <button 
            onClick={loadSnapshots}
            className="ml-2 text-red-800 underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white p-4 rounded-lg shadow">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold">Value History</h2>
        {onRefresh && (
          <button
            onClick={() => {
              loadSnapshots();
              onRefresh();
            }}
            className="text-sm text-blue-600 hover:text-blue-800"
            title="Refresh"
          >
            <i className="fas fa-sync-alt"></i>
          </button>
        )}
      </div>
      
      <div className="space-y-3 max-h-[40vh] min-h-[150px] overflow-y-auto">
        {snapshots.length === 0 ? (
          <div className="flex items-center justify-center h-full text-gray-500">
            <p>No value snapshots recorded yet.</p>
          </div>
        ) : (
          snapshots.slice(0, maxSnapshots).map((snapshot, index) => {
            const changeData = calculateChange(snapshot, index);
            const isLatest = index === 0;
            
            return (
              <div 
                key={snapshot.id} 
                className={`flex justify-between items-start text-sm border-b border-gray-100 pb-3 ${
                  isLatest ? 'bg-blue-50 -mx-2 px-2 py-2 rounded-lg border-blue-100' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <i className={`fas ${getSnapshotIcon()} w-4 text-center mt-1`} />
                  <div>
                    <p className="font-semibold text-gray-800">
                      {formatDate(snapshot.recordedDate)}
                      {isLatest && (
                        <span className="ml-2 text-xs bg-blue-500 text-white px-2 py-0.5 rounded-full">
                          Latest
                        </span>
                      )}
                    </p>
                    {renderSnapshotDetails(snapshot)}
                    {snapshot.notes && (
                      <p className="text-xs text-gray-400 mt-1 italic">
                        <i className="fas fa-sticky-note mr-1"></i>
                        {snapshot.notes}
                      </p>
                    )}
                  </div>
                </div>
                
                <div className="text-right">
                  <p className="font-bold text-gray-800">
                    {formatCurrency(snapshot.valueInr)}
                  </p>
                  {changeData && (
                    <p className={`text-xs ${changeData.change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {changeData.change >= 0 ? '+' : ''}{formatCurrency(changeData.change)}
                      <span className="ml-1">
                        ({changeData.change >= 0 ? '+' : ''}{changeData.percentChange.toFixed(2)}%)
                      </span>
                    </p>
                  )}
                </div>
              </div>
            );
          })
        )}
        
        {snapshots.length > maxSnapshots && (
          <p className="text-center text-sm text-gray-500 pt-2">
            Showing {maxSnapshots} of {snapshots.length} snapshots
          </p>
        )}
      </div>
    </div>
  );
};

export default SnapshotHistory;

