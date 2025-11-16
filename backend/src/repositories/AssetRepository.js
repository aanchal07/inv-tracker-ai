/**
 * AssetRepository - Data access for assets
 * 
 * Extends BaseRepository with asset-specific queries.
 * All asset data operations go through this repository.
 */

const BaseRepository = require('./BaseRepository');

class AssetRepository extends BaseRepository {
  /**
   * @param {MongoDB Database} db - MongoDB database instance
   */
  constructor(db) {
    const assetsCollection = db.collection('assets');
    super(assetsCollection, 'assets');
  }

  /**
   * Find all active assets (not deleted, not closed FDs)
   * @returns {Promise<Array>} Active assets
   */
  async findActiveAssets() {
    const filter = {
      status: { $ne: 'Deleted' },
      $or: [
        { type: { $ne: 'Fixed Deposit' } },
        { 'metadata.status': { $ne: 'Closed' } }
      ]
    };

    return this.findAll(filter);
  }

  /**
   * Find assets by type
   * @param {string} type - Asset type (Stock, Mutual Fund, Fixed Deposit, Bank Account)
   * @returns {Promise<Array>} Assets of specified type
   */
  async findByType(type) {
    return this.findAll({ type, status: { $ne: 'Deleted' } });
  }

  /**
   * Get portfolio distribution by asset type
   * Groups active assets by type and sums their values
   * @returns {Promise<Array>} Distribution data: [{type, totalValue}, ...]
   */
  async getDistribution() {
    const filter = {
      status: { $ne: 'Deleted' },
      $or: [
        { type: { $ne: 'Fixed Deposit' } },
        { 'metadata.status': { $ne: 'Closed' } }
      ]
    };

    const pipeline = [
      { $match: filter },
      {
        $group: {
          _id: '$type',
          totalValue: { $sum: '$currentValue' },
          count: { $sum: 1 }
        }
      },
      { $sort: { totalValue: -1 } }
    ];

    const results = await this.aggregate(pipeline);
    return results.map(r => ({
      type: r._id,
      totalValue: r.totalValue,
      count: r.count
    }));
  }

  /**
   * Get total portfolio value
   * Sums value of all active assets
   * @returns {Promise<number>} Total portfolio value
   */
  async getTotalValue() {
    const filter = {
      status: { $ne: 'Deleted' },
      $or: [
        { type: { $ne: 'Fixed Deposit' } },
        { 'metadata.status': { $ne: 'Closed' } }
      ]
    };

    const pipeline = [
      { $match: filter },
      {
        $group: {
          _id: null,
          totalValue: { $sum: '$currentValue' }
        }
      }
    ];

    const result = await this.aggregate(pipeline);
    return result[0]?.totalValue || 0;
  }

  /**
   * Get best performing asset (highest value)
   * @returns {Promise<Object|null>} Best asset or null
   */
  async getBestPerformer() {
    const filter = {
      status: { $ne: 'Deleted' },
      $or: [
        { type: { $ne: 'Fixed Deposit' } },
        { 'metadata.status': { $ne: 'Closed' } }
      ]
    };

    const pipeline = [
      { $match: filter },
      { $sort: { currentValue: -1 } },
      { $limit: 1 },
      {
        $project: {
          _id: 1,
          id: { $toString: '$_id' },
          name: 1,
          type: 1,
          currentValue: 1
        }
      }
    ];

    const results = await this.aggregate(pipeline);
    return results[0] || null;
  }

  /**
   * Get count of active assets
   * @returns {Promise<number>} Count of active assets
   */
  async countActiveAssets() {
    return this.count({ status: { $ne: 'Deleted' } });
  }

  /**
   * Get count of all assets
   * @returns {Promise<number>} Count of all assets
   */
  async countAll() {
    return this.count({});
  }

  /**
   * Find assets with value in range
   * @param {number} minValue - Minimum value (inclusive)
   * @param {number} maxValue - Maximum value (inclusive)
   * @returns {Promise<Array>} Assets in value range
   */
  async findByValueRange(minValue, maxValue) {
    return this.findAll(
      {
        currentValue: { $gte: minValue, $lte: maxValue },
        status: { $ne: 'Deleted' }
      },
      { sort: { currentValue: -1 } }
    );
  }

  /**
   * Search assets by name (case-insensitive)
   * @param {string} query - Search query
   * @returns {Promise<Array>} Matching assets
   */
  async searchByName(query) {
    return this.findAll({
      name: { $regex: query, $options: 'i' },
      status: { $ne: 'Deleted' }
    });
  }

  /**
   * Get assets created after date
   * @param {Date} date - Date to filter from
   * @returns {Promise<Array>} Assets created after date
   */
  async findRecentAssets(date) {
    return this.findAll(
      {
        createdAt: { $gte: date },
        status: { $ne: 'Deleted' }
      },
      { sort: { createdAt: -1 } }
    );
  }

  /**
   * Update asset value
   * @param {string} assetId - Asset ID
   * @param {number} newValue - New value
   * @returns {Promise<Object>} Updated asset
   */
  async updateValue(assetId, newValue) {
    return this.updateWithOperators(assetId, { $set: { currentValue: newValue } });
  }

  /**
   * Increment asset value
   * @param {string} assetId - Asset ID
   * @param {number} amount - Amount to add
   * @returns {Promise<Object>} Updated asset
   */
  async incrementValue(assetId, amount) {
    return this.updateWithOperators(assetId, { $inc: { currentValue: amount } });
  }

  /**
   * Soft delete asset
   * @param {string} assetId - Asset ID
   * @returns {Promise<boolean>} Success
   */
  async softDelete(assetId) {
    return this.delete(assetId, true);
  }

  /**
   * Hard delete asset
   * @param {string} assetId - Asset ID
   * @returns {Promise<boolean>} Success
   */
  async hardDelete(assetId) {
    return this.delete(assetId, false);
  }
}

module.exports = AssetRepository;
