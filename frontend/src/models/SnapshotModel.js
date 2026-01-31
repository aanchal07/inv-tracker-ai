/**
 * Snapshot Model - Handles snapshot-related data operations
 * Part of the Model layer in MVC architecture
 */

import ApiService from './ApiService.js';

class SnapshotModel {
  /**
   * Record a new snapshot for an asset
   * @param {string} assetId - Asset ID
   * @param {Object} snapshotData - Snapshot data
   * @returns {Promise<Object>} Created snapshot
   */
  static async record(assetId, snapshotData) {
    return await ApiService.post(`/api/assets/${assetId}/snapshots`, snapshotData);
  }

  /**
   * Get snapshot history for an asset
   * @param {string} assetId - Asset ID
   * @param {Object} options - Optional filters { startDate, endDate }
   * @returns {Promise<Array>} List of snapshots
   */
  static async getHistory(assetId, options = {}) {
    let endpoint = `/api/assets/${assetId}/snapshots`;
    const params = [];
    
    if (options.startDate) {
      params.push(`startDate=${options.startDate}`);
    }
    if (options.endDate) {
      params.push(`endDate=${options.endDate}`);
    }
    
    if (params.length > 0) {
      endpoint += `?${params.join('&')}`;
    }
    
    return await ApiService.get(endpoint);
  }

  /**
   * Get latest snapshot for an asset
   * @param {string} assetId - Asset ID
   * @returns {Promise<Object>} Latest snapshot
   */
  static async getLatest(assetId) {
    return await ApiService.get(`/api/assets/${assetId}/snapshots/latest`);
  }

  /**
   * Close a fixed deposit with maturity details
   * @param {string} assetId - Asset ID
   * @param {Object} closeData - { actualReceived, tdsDeducted, closedDate }
   * @returns {Promise<Object>} Updated asset
   */
  static async closeFD(assetId, closeData) {
    return await ApiService.post(`/api/assets/${assetId}/close-fd`, closeData);
  }

  /**
   * Format snapshot for display based on asset type
   * @param {Object} snapshot - Snapshot data
   * @param {string} assetType - Asset type
   * @returns {Object} Formatted snapshot data
   */
  static formatForDisplay(snapshot, assetType) {
    const formatted = {
      id: snapshot.id,
      recordedDate: snapshot.recordedDate,
      valueInr: snapshot.valueInr,
      notes: snapshot.notes,
      createdAt: snapshot.createdAt
    };

    switch (assetType) {
      case 'Stock':
        formatted.details = {
          quantity: snapshot.quantity,
          unitPriceUsd: snapshot.unitPriceUsd,
          exchangeRate: snapshot.exchangeRate
        };
        formatted.displayText = `${snapshot.quantity} shares @ $${snapshot.unitPriceUsd} (₹${snapshot.exchangeRate}/USD)`;
        break;
      
      case 'Mutual Fund':
        formatted.details = {
          units: snapshot.units,
          navInr: snapshot.navInr
        };
        formatted.displayText = `${snapshot.units} units @ NAV ₹${snapshot.navInr}`;
        break;
      
      case 'Bank Account':
      case 'Bank':
        formatted.details = {
          balance: snapshot.balance,
          externalCashFlow: snapshot.externalCashFlow
        };
        formatted.displayText = `Balance: ₹${snapshot.balance?.toLocaleString('en-IN')}`;
        if (snapshot.externalCashFlow) {
          const flowText = snapshot.externalCashFlow > 0 ? 'Deposit' : 'Withdrawal';
          formatted.displayText += ` (${flowText}: ₹${Math.abs(snapshot.externalCashFlow).toLocaleString('en-IN')})`;
        }
        break;
      
      case 'Fixed Deposit':
        formatted.details = {
          fdCurrentValue: snapshot.fdCurrentValue
        };
        formatted.displayText = `Accrued Value: ₹${snapshot.fdCurrentValue?.toLocaleString('en-IN')}`;
        break;
      
      default:
        formatted.displayText = `Value: ₹${snapshot.valueInr?.toLocaleString('en-IN')}`;
    }

    return formatted;
  }

  /**
   * Get icon for snapshot based on asset type
   * @param {string} assetType - Asset type
   * @returns {string} FontAwesome icon class
   */
  static getSnapshotIcon(assetType) {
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
  }

  /**
   * Format date for display
   * @param {string|Date} date - Date to format
   * @returns {string} Formatted date string
   */
  static formatDate(date) {
    return new Date(date).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  /**
   * Format currency for display
   * @param {number} value - Value to format
   * @param {string} currency - Currency code (default: INR)
   * @returns {string} Formatted currency string
   */
  static formatCurrency(value, currency = 'INR') {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency,
      maximumFractionDigits: 2
    }).format(value || 0);
  }
}

export default SnapshotModel;

