/**
 * Routes Index
 * 
 * Central registration point for all routes
 */

const { setupAssetRoutes } = require('./assetRoutes');
const { setupTransactionRoutes } = require('./transactionRoutes');
const { setupPortfolioRoutes } = require('./portfolioRoutes');
const { setupImportRoutes } = require('./importRoutes');

/**
 * Setup all application routes
 * @param {Express.App} app - Express application instance
 * @param {Container} container - DI container with services
 */
function setupRoutes(app, container) {
  setupAssetRoutes(app, container);
  setupTransactionRoutes(app, container);
  setupPortfolioRoutes(app, container);
  setupImportRoutes(app, container);

  // Future routes:
  // - etc.
}

module.exports = { setupRoutes };
