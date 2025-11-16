/**
 * TransactionController
 * 
 * HTTP request handlers for transaction endpoints
 * Delegates business logic to TransactionService
 */

const { ObjectId } = require('mongodb');

class TransactionController {
  constructor(transactionService) {
    this.transactionService = transactionService;
  }

  /**
   * Create a new transaction
   * POST /api/transactions
   * 
   * @param {Object} req - Express request
   * @param {Object} res - Express response
   */
  async create(req, res) {
    try {
      const { assetId, type, amount, description, date } = req.body;

      // Validate required fields
      if (!assetId || !type || amount === undefined) {
        return res.status(400).json({
          message: 'Missing required fields: assetId, type, amount'
        });
      }

      // Create transaction
      const transaction = await this.transactionService.create(
        assetId,
        type,
        amount,
        description || '',
        date || null
      );

      res.status(201).json(transaction);
    } catch (error) {
      if (error.message === 'Asset not found') {
        return res.status(404).json({ message: error.message });
      }
      if (error.message.includes('Invalid transaction type') || 
          error.message.includes('Amount must be')) {
        return res.status(400).json({ message: error.message });
      }
      res.status(500).json({ message: error.message });
    }
  }

  /**
   * Delete a transaction
   * DELETE /api/transactions/:id
   * 
   * @param {Object} req - Express request
   * @param {Object} res - Express response
   */
  async delete(req, res) {
    try {
      const { id } = req.params;

      // Validate ID format
      if (!ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid transaction ID format' });
      }

      // Delete transaction
      const result = await this.transactionService.delete(id);

      res.status(200).json(result);
    } catch (error) {
      if (error.message === 'Transaction not found') {
        return res.status(404).json({ message: error.message });
      }
      res.status(500).json({ message: error.message });
    }
  }

  /**
   * Get transactions for an asset
   * GET /api/assets/:assetId/transactions
   * 
   * @param {Object} req - Express request
   * @param {Object} res - Express response
   */
  async getTransactionsByAsset(req, res) {
    try {
      const { assetId } = req.params;

      // Validate ID format
      if (!ObjectId.isValid(assetId)) {
        return res.status(400).json({ message: 'Invalid asset ID format' });
      }

      // Get transactions
      const transactions = await this.transactionService.getTransactionsByAsset(assetId);

      res.status(200).json({
        assetId,
        transactions,
        count: transactions.length
      });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }

  /**
   * Get transaction history for an asset
   * GET /api/assets/:assetId/transactions/history
   * 
   * @param {Object} req - Express request
   * @param {Object} res - Express response
   */
  async getTransactionHistory(req, res) {
    try {
      const { assetId } = req.params;
      const { limit } = req.query;

      // Validate ID format
      if (!ObjectId.isValid(assetId)) {
        return res.status(400).json({ message: 'Invalid asset ID format' });
      }

      // Get transaction history
      const history = await this.transactionService.getTransactionHistory(
        assetId,
        limit ? parseInt(limit) : undefined
      );

      res.status(200).json({
        assetId,
        history,
        count: history.length
      });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }

  /**
   * Get value change summary for an asset
   * GET /api/assets/:assetId/transactions/summary
   * 
   * @param {Object} req - Express request
   * @param {Object} res - Express response
   */
  async getValueChangeSummary(req, res) {
    try {
      const { assetId } = req.params;

      // Validate ID format
      if (!ObjectId.isValid(assetId)) {
        return res.status(400).json({ message: 'Invalid asset ID format' });
      }

      // Get summary
      const summary = await this.transactionService.getValueChangeSummary(assetId);

      res.status(200).json({
        assetId,
        ...summary
      });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
}

module.exports = TransactionController;
