/**
 * TransactionRepository - Data access for transactions
 * 
 * Handles all transaction data operations.
 * Supports querying by asset, date range, and transaction type.
 */

const BaseRepository = require('./BaseRepository');
const { ObjectId } = require('mongodb');

class TransactionRepository extends BaseRepository {
  /**
   * @param {MongoDB Database} db - MongoDB database instance
   */
  constructor(db) {
    const transactionsCollection = db.collection('transactions');
    super(transactionsCollection, 'transactions');
  }

  /**
   * Find transactions for an asset
   * @param {string} assetId - Asset ID
   * @param {Object} options - Query options (sort, limit, skip)
   * @returns {Promise<Array>} Transactions for asset
   */
  async findByAsset(assetId, options = {}) {
    const objectId = this._toObjectId(assetId);
    const defaultSort = options.sort || { date: -1, _id: -1 };
    
    return this.findAll(
      { assetId: objectId },
      { ...options, sort: defaultSort }
    );
  }

  /**
   * Find transactions by type
   * @param {string} type - Transaction type: 'Credit', 'Debit', 'Update'
   * @returns {Promise<Array>} Transactions of specified type
   */
  async findByType(type) {
    return this.findAll(
      { type },
      { sort: { date: -1 } }
    );
  }

  /**
   * Find transactions in date range
   * @param {Date} startDate - Start date (inclusive)
   * @param {Date} endDate - End date (inclusive)
   * @returns {Promise<Array>} Transactions in date range
   */
  async findByDateRange(startDate, endDate) {
    return this.findAll(
      {
        date: {
          $gte: startDate,
          $lte: endDate
        }
      },
      { sort: { date: -1 } }
    );
  }

  /**
   * Get recent transactions (for dashboard)
   * @param {number} limit - Number of transactions to return (default: 100)
   * @returns {Promise<Array>} Recent transactions with asset names
   */
  async getRecentTransactions(limit = 100) {
    const pipeline = [
      { $sort: { date: -1, _id: -1 } },
      { $limit: limit },
      {
        $lookup: {
          from: 'assets',
          localField: 'assetId',
          foreignField: '_id',
          as: 'assetInfo'
        }
      },
      { $unwind: '$assetInfo' },
      {
        $project: {
          _id: 1,
          assetId: 1,
          type: 1,
          amount: 1,
          date: 1,
          description: 1,
          assetName: '$assetInfo.name'
        }
      }
    ];

    const results = await this.aggregate(pipeline);
    return this._transformIdArray(results);
  }

  /**
   * Calculate total amount for asset by transaction type
   * @param {string} assetId - Asset ID
   * @param {string} type - Transaction type
   * @returns {Promise<number>} Total amount
   */
  async sumByType(assetId, type) {
    const objectId = this._toObjectId(assetId);
    const pipeline = [
      {
        $match: {
          assetId: objectId,
          type: type
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' }
        }
      }
    ];

    const results = await this.aggregate(pipeline);
    return results[0]?.total || 0;
  }

  /**
   * Get transaction history chart data
   * Used for portfolio/asset value tracking over time
   * @param {string|null} assetId - Asset ID (optional, for specific asset)
   * @returns {Promise<Object>} Chart data {date: value, ...}
   */
  async getHistoricalData(assetId = null) {
    const matchQuery = assetId ? { assetId: this._toObjectId(assetId) } : {};

    const transactions = await this.findAll(
      matchQuery,
      { sort: { date: 1, _id: 1 } }
    );

    const dataPoints = {};
    const assetValues = {};

    transactions.forEach(tx => {
      const dateStr = new Date(tx.date).toISOString().split('T')[0];
      const txAssetId = tx.assetId.toString();

      // Initialize asset value if first transaction
      if (!assetValues[txAssetId]) {
        const initialTx = transactions.find(
          t => t.assetId.toString() === txAssetId && t.description === 'Initial investment'
        );
        assetValues[txAssetId] = initialTx ? initialTx.amount : 0;
      }

      // Calculate value based on transaction type
      if (tx.type === 'Credit' && tx.description !== 'Initial investment') {
        assetValues[txAssetId] += tx.amount;
      } else if (tx.type === 'Debit') {
        assetValues[txAssetId] -= tx.amount;
      } else if (tx.type === 'Update') {
        assetValues[txAssetId] = tx.amount;
      }

      dataPoints[dateStr] = assetValues[txAssetId];
    });

    return dataPoints;
  }

  /**
   * Count transactions for asset
   * @param {string} assetId - Asset ID
   * @returns {Promise<number>} Transaction count
   */
  async countByAsset(assetId) {
    const objectId = this._toObjectId(assetId);
    return this.count({ assetId: objectId });
  }

  /**
   * Delete all transactions for asset
   * @param {string} assetId - Asset ID
   * @returns {Promise<number>} Number deleted
   */
  async deleteByAsset(assetId) {
    const objectId = this._toObjectId(assetId);
    return this.deleteMany({ assetId: objectId });
  }

  /**
   * Get transactions with asset lookup
   * Joins with assets collection for complete transaction details
   * @param {Object} filter - MongoDB filter
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Transactions with asset info
   */
  async findWithAssetDetails(filter = {}, options = {}) {
    const defaultSort = options.sort || { date: -1 };
    const pipeline = [
      { $match: filter },
      { $sort: defaultSort },
      {
        $lookup: {
          from: 'assets',
          localField: 'assetId',
          foreignField: '_id',
          as: 'asset'
        }
      },
      {
        $unwind: {
          path: '$asset',
          preserveNullAndEmptyArrays: true
        }
      },
      {
        $project: {
          _id: 1,
          assetId: 1,
          type: 1,
          amount: 1,
          date: 1,
          description: 1,
          assetName: '$asset.name',
          assetType: '$asset.type'
        }
      }
    ];

    if (options.limit) {
      pipeline.push({ $limit: options.limit });
    }

    const results = await this.aggregate(pipeline);
    return this._transformIdArray(results);
  }

  /**
   * Get monthly summary
   * Groups transactions by month and asset
   * @returns {Promise<Array>} Monthly summary data
   */
  async getMonthlySummary() {
    const pipeline = [
      {
        $group: {
          _id: {
            year: { $year: '$date' },
            month: { $month: '$date' },
            type: '$type'
          },
          count: { $sum: 1 },
          totalAmount: { $sum: '$amount' }
        }
      },
      { $sort: { '_id.year': -1, '_id.month': -1 } }
    ];

    return this.aggregate(pipeline);
  }
}

module.exports = TransactionRepository;
