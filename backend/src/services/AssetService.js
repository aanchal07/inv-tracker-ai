/**
 * AssetService - Business logic for asset operations
 * 
 * Coordinates between repositories and uses them to implement business rules.
 * No knowledge of HTTP - pure business logic.
 */

class AssetService {
  /**
   * @param {AssetRepository} assetRepository - Data access layer for assets
   * @param {TransactionRepository} transactionRepository - Data access layer for transactions
   */
  constructor(assetRepository, transactionRepository) {
    this.assetRepository = assetRepository;
    this.transactionRepository = transactionRepository;
  }

  /**
   * Create a new asset with initial transaction
   * @param {Object} assetData - Asset data
   * @param {string} assetData.name - Asset name
   * @param {string} assetData.type - Asset type (Stock, Mutual Fund, Fixed Deposit, Bank Account)
   * @param {Object} assetData.metadata - Type-specific metadata
   * @param {number} assetData.amount - Initial amount (optional, calculated for some types)
   * @param {Date} assetData.date - Creation date (optional, defaults to now)
   * @returns {Promise<Object>} Created asset with id
   * @throws {Error} If validation fails
   */
  async create(assetData) {
    const { name, type, metadata, amount, date } = assetData;

    // Validate required fields
    if (!name || !type || !metadata) {
      throw new Error("Missing required fields: name, type, metadata");
    }

    // Calculate amount based on asset type
    let calculatedAmount = amount;

    if (type === 'Stock') {
      const { quantity, stockValueUSD, usdToINRRate } = metadata;
      if (quantity === undefined || stockValueUSD === undefined || usdToINRRate === undefined) {
        throw new Error("Stock requires: quantity, stockValueUSD, usdToINRRate");
      }
      calculatedAmount = parseFloat(quantity) * parseFloat(stockValueUSD) * parseFloat(usdToINRRate);
    }

    if (type === 'Mutual Fund') {
      const { units, nav } = metadata;
      if (units === undefined || nav === undefined) {
        throw new Error("Mutual Fund requires: units, nav");
      }
      calculatedAmount = parseFloat(units) * parseFloat(nav);
    }

    if (calculatedAmount === undefined) {
      throw new Error("Initial amount is missing or could not be calculated");
    }

    const creationDate = date ? new Date(date) : new Date();

    // Create the asset
    const newAsset = {
      name,
      type,
      currentValue: parseFloat(calculatedAmount),
      metadata: metadata || {},
      createdAt: creationDate,
      status: 'Active'
    };

    const asset = await this.assetRepository.create(newAsset);

    // Create initial transaction
    // Note: assetId should be stored as the MongoDB ObjectId (hex string will be converted internally)
    const { ObjectId } = require('mongodb');
    await this.transactionRepository.create({
      assetId: new ObjectId(asset.id),
      type: 'Credit',
      amount: parseFloat(calculatedAmount),
      date: creationDate,
      description: 'Initial investment'
    });

    return asset;
  }

  /**
   * Get portfolio summary
   * @returns {Promise<Object>} Portfolio summary with totals and distribution
   */
  async getPortfolioSummary() {
    const assets = await this.assetRepository.findAll({});
    const totalValue = await this.assetRepository.getTotalValue();
    const activeCount = await this.assetRepository.countActiveAssets();
    const bestPerformer = await this.assetRepository.getBestPerformer();
    const distribution = await this.assetRepository.getDistribution();

    // Get recent transactions with asset names
    const transactions = await this.transactionRepository.getRecentTransactions(100);

    return {
      totalValue,
      totalAssets: activeCount,
      bestPerformer: bestPerformer ? { name: bestPerformer.name } : { name: 'N/A' },
      assets: assets.map(a => ({
        id: a.id,
        name: a.name,
        type: a.type,
        currentValue: a.currentValue,
        metadata: a.metadata,
        createdAt: a.createdAt,
        status: a.status
      })),
      transactions,
      distribution: distribution.map(d => ({
        type: d.type,
        value: d.totalValue
      }))
    };
  }

  /**
   * Get asset by ID
   * @param {string} assetId - Asset ID
   * @returns {Promise<Object|null>} Asset or null
   */
  async getAsset(assetId) {
    return this.assetRepository.findById(assetId);
  }

  /**
   * Update asset
   * @param {string} assetId - Asset ID
   * @param {Object} updateData - Fields to update
   * @returns {Promise<Object>} Updated asset
   */
  async updateAsset(assetId, updateData) {
    const asset = await this.assetRepository.findById(assetId);
    if (!asset) {
      throw new Error("Asset not found");
    }

    const { name, type, metadata } = updateData;

    // Track Fixed Deposit status changes
    if (asset.type === 'Fixed Deposit' && metadata?.status) {
      const oldStatus = asset.metadata?.status || 'Active';
      const newStatus = metadata.status || 'Active';

      if (oldStatus !== newStatus) {
        const { ObjectId } = require('mongodb');
        await this.transactionRepository.create({
          assetId: new ObjectId(assetId),
          type: 'Update',
          amount: 0,
          date: new Date(),
          description: `Status changed from ${oldStatus} to ${newStatus}`
        });
      }
    }

    return this.assetRepository.update(assetId, { name, type, metadata });
  }

  /**
   * Soft delete asset (mark as deleted)
   * @param {string} assetId - Asset ID
   * @returns {Promise<Object>} Deleted asset
   */
  async deleteAsset(assetId) {
    const asset = await this.assetRepository.findById(assetId);
    if (!asset) {
      throw new Error("Asset not found");
    }

    return this.assetRepository.softDelete(assetId).then(() => ({
      ...asset,
      status: 'Deleted'
    }));
  }

  /**
   * Permanently delete asset and all transactions
   * @param {string} assetId - Asset ID
   * @returns {Promise<Object>} Deletion summary
   */
  async permanentlyDeleteAsset(assetId) {
    const asset = await this.assetRepository.findById(assetId);
    if (!asset) {
      throw new Error("Asset not found");
    }

    // Delete all transactions for this asset
    const deletedTxCount = await this.transactionRepository.deleteByAsset(assetId);

    // Delete the asset
    await this.assetRepository.hardDelete(assetId);

    return {
      message: "Asset permanently deleted",
      deletedTransactions: deletedTxCount,
      assetName: asset.name
    };
  }

  /**
   * Get historical chart data for asset or portfolio
   * @param {string|null} assetId - Asset ID (optional)
   * @returns {Promise<Object>} Chart data {date: value, ...}
   */
  async getChartData(assetId = null) {
    if (assetId) {
      // Asset-specific chart data
      return this.transactionRepository.getHistoricalData(assetId);
    }

    // Portfolio chart data
    const transactions = await this.transactionRepository.findAll({}, { sort: { date: 1, _id: 1 } });

    const dataPoints = {};
    const assetValues = {};
    const inactiveAssetIds = new Set();

    // Find inactive assets
    const inactiveAssets = await this.assetRepository.findAll({
      $or: [
        { status: 'Deleted' },
        { type: 'Fixed Deposit', 'metadata.status': 'Closed' }
      ]
    });

    inactiveAssets.forEach(a => {
      inactiveAssetIds.add(a.id);
    });

    // Calculate portfolio value over time
    transactions.forEach(tx => {
      const dateStr = new Date(tx.date).toISOString().split('T')[0];
      const txAssetId = tx.assetId;

      if (!assetValues[txAssetId]) {
        const initialTx = transactions.find(
          t => t.assetId === txAssetId && t.description === 'Initial investment'
        );
        assetValues[txAssetId] = initialTx ? initialTx.amount : 0;
      }

      if (tx.type === 'Credit' && tx.description !== 'Initial investment') {
        assetValues[txAssetId] += tx.amount;
      } else if (tx.type === 'Debit') {
        assetValues[txAssetId] -= tx.amount;
      } else if (tx.type === 'Update') {
        assetValues[txAssetId] = tx.amount;
      }

      let totalPortfolioValue = 0;
      for (const id in assetValues) {
        if (!inactiveAssetIds.has(id)) {
          totalPortfolioValue += assetValues[id];
        }
      }

      dataPoints[dateStr] = totalPortfolioValue;
    });

    return dataPoints;
  }

  /**
   * Get all assets by type
   * @param {string} type - Asset type
   * @returns {Promise<Array>} Assets of that type
   */
  async getAssetsByType(type) {
    return this.assetRepository.findByType(type);
  }

  /**
   * Get all active assets
   * @returns {Promise<Array>} All non-deleted assets
   */
  async getAllAssets() {
    return this.assetRepository.findAll({ isDeleted: false });
  }

  /**
   * Get distribution by asset type
   * @returns {Promise<Array>} Distribution data
   */
  async getDistribution() {
    return this.assetRepository.getDistribution();
  }

  /**
   * Get portfolio total value
   * @returns {Promise<number>} Total value
   */
  async getTotalValue() {
    return this.assetRepository.getTotalValue();
  }
}

module.exports = AssetService;
