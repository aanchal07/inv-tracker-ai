/**
 * Asset Model - Handles asset-related data operations
 * Part of the Model layer in MVC architecture
 * 
 * Updated for Java Backend API
 * Uses asset type configs for validation and transformation
 */

import ApiService from './ApiService.js';
import { 
  getAssetConfig, 
  toBackendType, 
  toFrontendType,
  assetTypeConfigs 
} from './assetTypes';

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
   * Restore a deleted asset
   * @param {string} assetId - Asset ID
   * @returns {Promise<Object>} Restored asset
   */
  static async restore(assetId) {
    return await ApiService.post(`/api/assets/${assetId}/restore`);
  }

  /**
   * Get all inactive (closed/deleted) assets
   * @returns {Promise<Array>} List of inactive assets
   */
  static async getAllInactive() {
    return await ApiService.get('/api/assets?onlyInactive=true');
  }

  /**
   * Get all assets including inactive ones
   * @returns {Promise<Array>} List of all assets
   */
  static async getAllIncludingInactive() {
    return await ApiService.get('/api/assets?includeInactive=true');
  }

  /**
   * Get all assets including inactive ones in legacy (frontend-friendly) format
   * This returns assets with metadata object properly structured
   * @returns {Promise<Array>} List of all assets in legacy format
   */
  static async getAllIncludingInactiveLegacy() {
    return await ApiService.get('/api/assets-legacy?includeInactive=true');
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
   * Uses asset type configs for type-specific transformations
   * @param {Object} frontendData - Frontend asset data format
   * @returns {Object} Backend request format
   */
  static transformToBackendFormat(frontendData) {
    const backendData = {
      name: frontendData.name,
      assetType: toBackendType(frontendData.type),
      notes: frontendData.notes
    };

    // Get type-specific config and apply its transformation
    const config = getAssetConfig(frontendData.type);
    if (config && config.toBackend) {
      const typeSpecificData = config.toBackend(frontendData);
      Object.assign(backendData, typeSpecificData);
    }

    return backendData;
  }

  /**
   * Transform backend asset to frontend format for display
   * Uses asset type configs for type-specific transformations
   * @param {Object} backendAsset - Backend asset format
   * @returns {Object} Frontend display format
   */
  static transformToFrontendFormat(backendAsset) {
    const frontendType = toFrontendType(backendAsset.assetType);
    
    // Get type-specific metadata from config
    const config = getAssetConfig(backendAsset.assetType);
    const metadata = config && config.toFrontendMetadata 
      ? config.toFrontendMetadata(backendAsset)
      : {};

    return {
      _id: backendAsset.id,
      id: backendAsset.id,
      name: backendAsset.name,
      type: frontendType,
      status: backendAsset.status,
      currentValue: backendAsset.currentValue || 0,
      currency: backendAsset.currency || 'INR',
      metadata,
      createdAt: backendAsset.createdAt,
      updatedAt: backendAsset.updatedAt,
      notes: backendAsset.notes
    };
  }

  /**
   * Validate asset data before submission
   * Uses asset type configs for type-specific validation
   * @param {Object} assetData - Asset data to validate
   * @returns {Object} Validation result {isValid: boolean, errors: array}
   */
  static validateAssetData(assetData) {
    const errors = [];
    const type = assetData.type || assetData.assetType;

    // Common validation
    if (!assetData.name?.trim()) {
      errors.push('Asset name is required');
    }

    if (!type) {
      errors.push('Asset type is required');
    }

    // Type-specific validation from config
    const config = getAssetConfig(type);
    if (config && config.validate) {
      const typeErrors = config.validate(assetData, assetData.editMode);
      errors.push(...typeErrors);
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Check if asset is inactive (closed or deleted)
   * @param {Object} asset - Asset object
   * @returns {boolean} True if asset is inactive
   */
  static isInactive(asset) {
    const status = asset.status?.toUpperCase();
    return status === 'CLOSED' || status === 'DELETED' ||
           (asset.type === 'Fixed Deposit' && asset.metadata?.status === 'Closed');
  }

  /**
   * Check if asset is deleted
   * @param {Object} asset - Asset object
   * @returns {boolean} True if asset is deleted
   */
  static isDeleted(asset) {
    const status = asset.status?.toUpperCase();
    return status === 'DELETED';
  }

  /**
   * Check if asset is closed (but not deleted)
   * @param {Object} asset - Asset object
   * @returns {boolean} True if asset is closed
   */
  static isClosed(asset) {
    const status = asset.status?.toUpperCase();
    return status === 'CLOSED' || 
           (asset.type === 'Fixed Deposit' && asset.metadata?.status === 'Closed');
  }

  /**
   * Get asset type icon class
   * Uses asset type configs
   * @param {string} type - Asset type
   * @returns {string} FontAwesome icon class
   */
  static getAssetIcon(type) {
    const config = getAssetConfig(type);
    return config ? config.icon : 'fa-question';
  }
}

export default AssetModel;
