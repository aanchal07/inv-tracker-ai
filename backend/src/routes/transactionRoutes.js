/**
 * Transaction Routes
 * 
 * Defines all transaction endpoints
 */

const TransactionController = require('../controllers/TransactionController');

function setupTransactionRoutes(app, container) {
  const transactionService = container.resolve('TransactionService');
  const controller = new TransactionController(transactionService);

  // Create transaction
  app.post('/api/transactions', (req, res) => controller.create(req, res));

  // Delete transaction
  app.delete('/api/transactions/:id', (req, res) => controller.delete(req, res));

  // Get transactions for asset
  app.get('/api/assets/:assetId/transactions', (req, res) => 
    controller.getTransactionsByAsset(req, res));

  // Get transaction history for asset
  app.get('/api/assets/:assetId/transactions/history', (req, res) => 
    controller.getTransactionHistory(req, res));

  // Get value change summary for asset
  app.get('/api/assets/:assetId/transactions/summary', (req, res) => 
    controller.getValueChangeSummary(req, res));
}

module.exports = { setupTransactionRoutes };
