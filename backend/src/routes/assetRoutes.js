/**
 * Asset Routes
 * 
 * All asset-related endpoints:
 * - POST   /api/assets            - Create new asset
 * - PUT    /api/assets/:id        - Update asset
 * - DELETE /api/assets/:id        - Soft delete asset
 * - DELETE /api/assets/:id/permanent - Permanently delete asset
 * - GET    /api/summary           - Get portfolio summary
 * - GET    /api/chart-data        - Get chart data
 */

const AssetController = require('../controllers/AssetController');

/**
 * Register asset routes
 * @param {Express.App} app - Express application instance
 * @param {Container} container - DI container with services
 */
function setupAssetRoutes(app, container) {
  const assetService = container.resolve('AssetService');
  const assetController = new AssetController(assetService);

  // Bind methods to preserve 'this' context
  const boundCreate = assetController.create.bind(assetController);
  const boundUpdate = assetController.update.bind(assetController);
  const boundDelete = assetController.delete.bind(assetController);
  const boundPermanentlyDelete = assetController.permanentlyDelete.bind(assetController);
  const boundGetSummary = assetController.getSummary.bind(assetController);
  const boundGetChartData = assetController.getChartData.bind(assetController);

  // Asset management endpoints
  app.post('/api/assets', boundCreate);
  app.put('/api/assets/:id', boundUpdate);
  app.delete('/api/assets/:id', boundDelete);
  app.delete('/api/assets/:id/permanent', boundPermanentlyDelete);

  // Portfolio summary endpoints
  app.get('/api/summary', boundGetSummary);
  app.get('/api/chart-data', boundGetChartData);
}

module.exports = { setupAssetRoutes };
