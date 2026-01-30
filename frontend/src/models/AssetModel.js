/**
 * Asset Model - Handles asset-related data operations
 * Part of the Model layer in MVC architecture
 * 
 * Updated for Java Backend API
 */

import ApiService from './ApiService.js';

class AssetModel {
  /**
   * Get all active assets
   * @param {string} type - Optional asset type filter (STOCK, MUTUAL_FUND, FIXED_DEPOSIT, BANK_ACCOUNT)
   * @returns {Promise<Array>} List of assets
   */
  static async getAll(type = null) {
    const endpoint = type ? `/api/assets?type=${type}` : '/api/assets';
    return await ApiService.get(endpoint);
  }

  /**
   * Get asset by ID
   * @param {string} assetId - Asset ID
   * @returns {Promise<Object>} Asset details
   */
  static async getById(assetId) {
    return await ApiService.get(`/api/assets/${assetId}`);
  }

  /**
   * Create a new asset
   * @param {Object} assetData - Asset data
   * @returns {Promise<Object>} Created asset
   */
  static async create(assetData) {
    // Transform frontend format to Java backend format
    const requestData = this.transformToBackendFormat(assetData);
    return await ApiService.post('/api/assets', requestData);
  }

  /**
   * Update asset notes
   * @param {string} assetId - Asset ID
   * @param {string} notes - Updated notes
   * @returns {Promise<Object>} Updated asset
   */
  static async updateNotes(assetId, notes) {
    return await ApiService.put(`/api/assets/${assetId}/notes`, { notes });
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
   * Permanently delete an asset and all its snapshots/transactions
   * @param {string} assetId - Asset ID
   * @returns {Promise<Object>} { assetName, deletedTransactions }
   */
  static async deletePermanent(assetId) {
    return await ApiService.delete(`/api/assets/${assetId}/permanent`);
  }

  /**
   * Close an asset
   * @param {string} assetId - Asset ID
   * @returns {Promise<Object>} Updated asset
   */
  static async close(assetId) {
    return await ApiService.post(`/api/assets/${assetId}/close`);
  }

  /**
   * Close a fixed deposit with maturity details
   * @param {string} assetId - Asset ID
   * @param {Object} maturityDetails - { actualReceived, tdsDeducted, closedDate }
   * @returns {Promise<Object>} Updated asset
   */
  static async closeFD(assetId, maturityDetails) {
    return await ApiService.post(`/api/assets/${assetId}/close-fd`, maturityDetails);
  }

  /**
   * Record a new snapshot for an asset
   * @param {string} assetId - Asset ID
   * @param {Object} snapshotData - Snapshot data
   * @returns {Promise<Object>} Created snapshot
   */
  static async recordSnapshot(assetId, snapshotData) {
    return await ApiService.post(`/api/assets/${assetId}/snapshots`, snapshotData);
  }

  /**
   * Get snapshot history for an asset
   * @param {string} assetId - Asset ID
   * @returns {Promise<Array>} List of snapshots
   */
  static async getSnapshots(assetId) {
    return await ApiService.get(`/api/assets/${assetId}/snapshots`);
  }

  /**
   * Get latest snapshot for an asset
   * @param {string} assetId - Asset ID
   * @returns {Promise<Object>} Latest snapshot
   */
  static async getLatestSnapshot(assetId) {
    return await ApiService.get(`/api/assets/${assetId}/snapshots/latest`);
  }

  /**
   * Get portfolio summary
   * @returns {Promise<Object>} Portfolio summary
   */
  static async getSummary() {
    return await ApiService.get('/api/summary');
  }

  /**
   * Get chart data for portfolio or specific asset
   * @param {string|null} assetId - Optional asset ID for asset-specific chart
   * @returns {Promise<Object>} Chart data in {date: value} format
   */
  static async getChartData(assetId = null) {
    const endpoint = assetId ? `/api/chart-data?assetId=${assetId}` : '/api/chart-data';
    return await ApiService.get(endpoint);
  }

  /**
   * Get portfolio XIRR
   * @returns {Promise<Object>} XIRR result
   */
  static async getPortfolioXirr() {
    return await ApiService.get('/api/portfolio/xirr');
  }

  /**
   * Get asset XIRR
   * @param {string} assetId - Asset ID
   * @returns {Promise<Object>} XIRR result
   */
  static async getAssetXirr(assetId) {
    return await ApiService.get(`/api/portfolio/xirr/${assetId}`);
  }

  /**
   * Transform frontend asset data to Java backend format
   * @param {Object} frontendData - Frontend asset data format
   * @returns {Object} Backend request format
   */
  static transformToBackendFormat(frontendData) {
    const typeMap = {
      'Stock': 'STOCK',
      'Mutual Fund': 'MUTUAL_FUND',
      'Fixed Deposit': 'FIXED_DEPOSIT',
      'Bank Account': 'BANK_ACCOUNT',
      'Bank': 'BANK_ACCOUNT'
    };

    const backendData = {
      name: frontendData.name,
      assetType: typeMap[frontendData.type] || frontendData.type,
      notes: frontendData.notes
    };

    // Add type-specific fields from metadata
    const meta = frontendData.metadata || {};
    
    switch (backendData.assetType) {
      case 'STOCK':
        backendData.ticker = meta.ticker || meta.symbol || frontendData.name;
        backendData.exchange = meta.exchange;
        // Include initial snapshot data for stock
        if (meta.quantity && meta.quantity !== '') {
          backendData.quantity = parseFloat(meta.quantity);
        }
        if (meta.stockValueUSD && meta.stockValueUSD !== '') {
          backendData.unitPriceUsd = parseFloat(meta.stockValueUSD);
        }
        if (meta.usdToINRRate && meta.usdToINRRate !== '') {
          backendData.exchangeRate = parseFloat(meta.usdToINRRate);
        }
        if (frontendData.date) {
          backendData.recordedDate = frontendData.date;
        }
        break;
      case 'MUTUAL_FUND':
        backendData.fundHouse = meta.fundHouse;
        backendData.schemeCode = meta.schemeCode;
        backendData.schemeType = meta.schemeType || meta.category;
        // Include initial snapshot data for mutual fund
        if (meta.units && meta.units !== '') {
          backendData.units = parseFloat(meta.units);
        }
        if (meta.nav && meta.nav !== '') {
          backendData.navInr = parseFloat(meta.nav);
        }
        if (frontendData.date) {
          backendData.recordedDate = frontendData.date;
        }
        break;
      case 'FIXED_DEPOSIT':
        backendData.bankName = meta.bankName || meta.bank;
        backendData.principal = meta.principal || meta.amount;
        backendData.interestRate = meta.interestRate || meta.rate;
        backendData.compoundingFreq = meta.compoundingFreq || 'QUARTERLY';
        backendData.startDate = meta.startDate || meta.depositDate;
        backendData.maturityDate = meta.maturityDate;
        break;
      case 'BANK_ACCOUNT':
        backendData.bankName = meta.bankName || meta.bank || frontendData.name;
        backendData.accountType = meta.accountType || 'SAVINGS';
        backendData.accountNumberHint = meta.accountNumber?.slice(-4);
        backendData.ifscCode = meta.ifscCode;
        // Include initial balance and date for creating first snapshot
        if (frontendData.amount) {
          backendData.initialBalance = parseFloat(frontendData.amount);
        }
        if (frontendData.date) {
          backendData.recordedDate = frontendData.date;
        }
        break;
    }

    return backendData;
  }

  /**
   * Transform backend asset to frontend format for display
   * @param {Object} backendAsset - Backend asset format
   * @returns {Object} Frontend display format
   */
  static transformToFrontendFormat(backendAsset) {
    const typeMap = {
      'STOCK': 'Stock',
      'MUTUAL_FUND': 'Mutual Fund',
      'FIXED_DEPOSIT': 'Fixed Deposit',
      'BANK_ACCOUNT': 'Bank Account'
    };

    return {
      _id: backendAsset.id,
      id: backendAsset.id,
      name: backendAsset.name,
      type: typeMap[backendAsset.assetType] || backendAsset.assetType,
      status: backendAsset.status,
      currentValue: backendAsset.currentValue || 0,
      currency: backendAsset.currency || 'INR',
      metadata: {
        ticker: backendAsset.ticker,
        exchange: backendAsset.exchange,
        fundHouse: backendAsset.fundHouse,
        schemeCode: backendAsset.schemeCode,
        schemeType: backendAsset.schemeType,
        bankName: backendAsset.bankName,
        principal: backendAsset.principal,
        interestRate: backendAsset.interestRate,
        startDate: backendAsset.startDate,
        maturityDate: backendAsset.maturityDate,
        accountType: backendAsset.accountType
      },
      createdAt: backendAsset.createdAt,
      updatedAt: backendAsset.updatedAt,
      notes: backendAsset.notes
    };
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

    if (!assetData.type && !assetData.assetType) {
      errors.push('Asset type is required');
    }

    const type = assetData.type || assetData.assetType;

    // Stock-specific validation
    if ((type === 'Stock' || type === 'STOCK') && !assetData.editMode) {
      if (!assetData.metadata?.ticker && !assetData.ticker) {
        errors.push('Ticker symbol is required for stocks');
      }
    }

    // Fixed Deposit validation
    if (type === 'Fixed Deposit' || type === 'FIXED_DEPOSIT') {
      const meta = assetData.metadata || assetData;
      if (!meta.principal || meta.principal <= 0) {
        errors.push('Principal amount is required for fixed deposits');
      }
      if (!meta.interestRate || meta.interestRate <= 0 || meta.interestRate > 50) {
        errors.push('Interest rate must be between 0 and 50%');
      }
      if (!meta.startDate) {
        errors.push('Start date is required for fixed deposits');
      }
      if (!meta.maturityDate) {
        errors.push('Maturity date is required for fixed deposits');
      }
    }

    // Bank Account validation
    // Note: bankName will fallback to asset name in transformToBackendFormat,
    // so we don't need to validate it here as long as asset name is provided
    // (which is already validated above)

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
