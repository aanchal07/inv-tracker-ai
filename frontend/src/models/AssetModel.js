/**
 * Asset Model - Handles asset-related data operations
 * Part of the Model layer in MVC architecture
 */

import ApiService from './ApiService.js';

class AssetModel {
  /**
   * Create a new asset
   * @param {Object} assetData - Asset data
   * @returns {Promise<Object>} Created asset
   */
  static async create(assetData) {
    return await ApiService.post('/api/assets', assetData);
  }

  /**
   * Update an existing asset
   * @param {string} assetId - Asset ID
   * @param {Object} assetData - Updated asset data
   * @returns {Promise<Object>} Updated asset
   */
  static async update(assetId, assetData) {
    return await ApiService.put(`/api/assets/${assetId}`, assetData);
  }

  /**
   * Delete an asset (soft delete)
   * @param {string} assetId - Asset ID
   * @returns {Promise<void>}
   */
  static async delete(assetId) {
    return await ApiService.delete(`/api/assets/${assetId}`);
  }

  /**
   * Permanently delete an asset (hard delete)
   * This will also delete all associated transactions
   * @param {string} assetId - Asset ID
   * @returns {Promise<Object>} Deletion result with count of deleted transactions
   */
  static async deletePermanent(assetId) {
    return await ApiService.delete(`/api/assets/${assetId}/permanent`);
  }

  /**
   * Get portfolio summary including assets
   * @returns {Promise<Object>} Portfolio summary
   */
  static async getSummary() {
    return await ApiService.get('/api/summary');
  }

  /**
   * Get chart data for portfolio or specific asset
   * @param {string|null} assetId - Asset ID (optional)
   * @returns {Promise<Object>} Chart data points
   */
  static async getChartData(assetId = null) {
    const endpoint = assetId ? `/api/chart-data?assetId=${assetId}` : '/api/chart-data';
    return await ApiService.get(endpoint);
  }

  /**
   * Validate asset data before submission
   * @param {Object} assetData - Asset data to validate
   * @returns {Object} Validation result {isValid: boolean, errors: array}
   */
  static validateAssetData(assetData) {
    const errors = [];

    if (!assetData.name?.trim()) {
      errors.push('Asset name is required');
    }

    if (!assetData.type) {
      errors.push('Asset type is required');
    }

    // Stock-specific validation
    if (assetData.type === 'Stock' && !assetData.editMode) {
      if (!assetData.metadata?.quantity || assetData.metadata.quantity <= 0) {
        errors.push('Valid quantity is required for stocks');
      }
      if (!assetData.metadata?.stockValueUSD || assetData.metadata.stockValueUSD <= 0) {
        errors.push('Valid stock price (USD) is required');
      }
      if (!assetData.metadata?.usdToINRRate || assetData.metadata.usdToINRRate <= 0) {
        errors.push('Valid USD to INR rate is required');
      }
    }

    // Mutual Fund-specific validation
    if (assetData.type === 'Mutual Fund' && !assetData.editMode) {
      if (!assetData.metadata?.units || assetData.metadata.units <= 0) {
        errors.push('Valid number of units is required for mutual funds');
      }
      if (!assetData.metadata?.nav || assetData.metadata.nav <= 0) {
        errors.push('Valid NAV per unit is required for mutual funds');
      }
    }

    // Fixed Deposit validation
    if (assetData.type === 'Fixed Deposit') {
      if (assetData.metadata?.interestRate && (assetData.metadata.interestRate < 0 || assetData.metadata.interestRate > 100)) {
        errors.push('Interest rate must be between 0 and 100');
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Check if asset is inactive
   * @param {Object} asset - Asset object
   * @returns {boolean} True if asset is inactive
   */
  static isInactive(asset) {
    return (asset.type === 'Fixed Deposit' && asset.metadata?.status === 'Closed') || 
           asset.status === 'Deleted';
  }

  /**
   * Check if asset is deleted
   * @param {Object} asset - Asset object
   * @returns {boolean} True if asset is deleted
   */
  static isDeleted(asset) {
    return asset.status === 'Deleted';
  }

  /**
   * Get asset type icon class
   * @param {string} type - Asset type
   * @returns {string} FontAwesome icon class
   */
  static getAssetIcon(type) {
    const iconMap = {
      'Bank': 'fa-building-columns',
      'Bank Account': 'fa-building-columns',
      'Stock': 'fa-chart-line',
      'Mutual Fund': 'fa-layer-group',
      'Fixed Deposit': 'fa-piggy-bank'
    };
    return iconMap[type] || 'fa-question';
  }
}

export default AssetModel;
