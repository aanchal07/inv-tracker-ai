/**
 * TransactionService
 * 
 * Handles transaction business logic:
 * - Creating transactions (Credit, Debit, Update)
 * - Deleting transactions and reversing changes
 * - Transaction validation
 */

const { ObjectId } = require('mongodb');

class TransactionService {
  constructor(transactionRepository, assetRepository) {
    this.transactionRepository = transactionRepository;
    this.assetRepository = assetRepository;
  }

  /**
   * Create a new transaction
   * 
   * Transaction types:
   * - Credit: Add value to asset (e.g., additional investment)
   * - Debit: Subtract value from asset (e.g., partial withdrawal)
   * - Update: Set asset to exact value (e.g., portfolio revaluation)
   * 
   * @param {string|ObjectId} assetId - Asset ID (string or ObjectId)
   * @param {string} type - Transaction type (Credit, Debit, Update)
   * @param {number} amount - Amount for transaction
   * @param {string} description - Transaction description
   * @param {Date} date - Transaction date (optional, defaults to now)
   * @returns {Promise<Object>} Created transaction
   * @throws {Error} If asset not found or invalid input
   */
  async create(assetId, type, amount, description = '', date = null) {
    // Convert assetId to ObjectId if string (handles both ObjectId hex strings and regular strings)
    let assetObjectId;
    try {
      assetObjectId = typeof assetId === 'string' ? new ObjectId(assetId) : assetId;
    } catch (err) {
      throw new Error('Invalid asset ID format');
    }

    // Validate inputs
    if (!assetObjectId || !type || amount === undefined || amount === null) {
      throw new Error('Missing required fields: assetId, type, amount');
    }

    // Validate transaction type
    const validTypes = ['Credit', 'Debit', 'Update'];
    if (!validTypes.includes(type)) {
      throw new Error(`Invalid transaction type. Must be one of: ${validTypes.join(', ')}`);
    }

    // Validate amount
    if (typeof amount !== 'number' || amount < 0) {
      throw new Error('Amount must be a non-negative number');
    }

    // Verify asset exists
    const asset = await this.assetRepository.findById(assetObjectId);
    if (!asset) {
      throw new Error('Asset not found');
    }

    // Calculate value change based on transaction type
    let valueChange = 0;
    let newAssetValue = asset.currentValue;

    if (type === 'Credit') {
      valueChange = amount;
      newAssetValue = asset.currentValue + amount;
    } else if (type === 'Debit') {
      valueChange = -amount;
      newAssetValue = asset.currentValue - amount;
    } else if (type === 'Update') {
      valueChange = amount - asset.currentValue;
      newAssetValue = amount;
    }

    // Create transaction record
    const transaction = {
      assetId: assetObjectId,
      type,
      amount,
      valueChange,
      description,
      date: date ? new Date(date) : new Date(),
      createdAt: new Date()
    };

    const createdTransaction = await this.transactionRepository.create(transaction);

    // Update asset's current value
    await this.assetRepository.update(assetObjectId, { currentValue: newAssetValue });

    return createdTransaction;
  }

  /**
   * Delete a transaction and reverse its effects
   * 
   * @param {string} transactionId - Transaction ID to delete
   * @returns {Promise<Object>} Deletion result with reversed amount
   * @throws {Error} If transaction not found
   */
  async delete(transactionId) {
    // Convert to ObjectId if string
    const txObjectId = typeof transactionId === 'string' ? new ObjectId(transactionId) : transactionId;

    // Find transaction
    const transaction = await this.transactionRepository.findById(txObjectId);
    if (!transaction) {
      throw new Error('Transaction not found');
    }

    // Get the asset to reverse the value change
    const asset = await this.assetRepository.findById(transaction.assetId);
    if (!asset) {
      throw new Error('Associated asset not found');
    }

    // Reverse the value change
    const reversedAmount = -transaction.valueChange;
    const newAssetValue = asset.currentValue + reversedAmount;

    // Update asset value
    await this.assetRepository.update(transaction.assetId, { currentValue: newAssetValue });

    // Delete transaction
    await this.transactionRepository.delete(txObjectId);

    return {
      message: 'Transaction deleted successfully',
      reversedAmount,
      assetId: transaction.assetId.toString(),
      newAssetValue
    };
  }

  /**
   * Get all transactions for an asset
   * 
   * @param {string} assetId - Asset ID
   * @returns {Promise<Array>} Array of transactions
   */
  async getTransactionsByAsset(assetId) {
    const assetObjectId = typeof assetId === 'string' ? new ObjectId(assetId) : assetId;
    return this.transactionRepository.findByAsset(assetObjectId);
  }

  /**
   * Get transaction by ID
   * 
   * @param {string} transactionId - Transaction ID
   * @returns {Promise<Object|null>} Transaction or null if not found
   */
  async getTransactionById(transactionId) {
    const txObjectId = typeof transactionId === 'string' ? new ObjectId(transactionId) : transactionId;
    return this.transactionRepository.findById(txObjectId);
  }

  /**
   * Get all transactions (with optional filtering)
   * 
   * @param {Object} filters - Optional filters
   * @returns {Promise<Array>} Array of transactions
   */
  async getAllTransactions(filters = {}) {
    return this.transactionRepository.findAll(filters);
  }

  /**
   * Get transaction history for an asset (sorted by date)
   * 
   * @param {string} assetId - Asset ID
   * @param {number} limit - Maximum number of transactions (optional)
   * @returns {Promise<Array>} Transactions sorted by date (newest first)
   */
  async getTransactionHistory(assetId, limit = 100) {
    const assetObjectId = typeof assetId === 'string' ? new ObjectId(assetId) : assetId;
    const transactions = await this.transactionRepository.findByAsset(assetObjectId);
    
    // Sort by date descending (newest first)
    const sorted = transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
    
    return limit ? sorted.slice(0, limit) : sorted;
  }

  /**
   * Calculate cumulative value changes for an asset
   * 
   * @param {string} assetId - Asset ID
   * @returns {Promise<Object>} Summary of value changes
   */
  async getValueChangeSummary(assetId) {
    const assetObjectId = typeof assetId === 'string' ? new ObjectId(assetId) : assetId;
    const transactions = await this.transactionRepository.findByAsset(assetObjectId);

    const summary = {
      totalCredits: 0,
      totalDebits: 0,
      totalUpdates: 0,
      netChange: 0,
      transactionCount: transactions.length
    };

    transactions.forEach(tx => {
      if (tx.type === 'Credit') {
        summary.totalCredits += tx.amount;
      } else if (tx.type === 'Debit') {
        summary.totalDebits += tx.amount;
      } else if (tx.type === 'Update') {
        summary.totalUpdates += 1; // Count updates, not sum them
      }
      summary.netChange += tx.valueChange;
    });

    return summary;
  }
}

module.exports = TransactionService;
