/**
 * Portfolio Routes
 * 
 * HTTP endpoints for portfolio-level operations
 */

const PortfolioController = require('../controllers/PortfolioController');

/**
 * Setup portfolio routes
 * @param {Express.App} app - Express application
 * @param {Container} container - DI container
 */
function setupPortfolioRoutes(app, container) {
  const portfolioService = container.resolve('PortfolioService');
  const portfolioController = new PortfolioController(portfolioService);

  // Bind methods to preserve 'this' context
  const boundGetSummary = portfolioController.getSummary.bind(portfolioController);
  const boundGetCapitalGains = portfolioController.getCapitalGains.bind(portfolioController);
  const boundGetAllocation = portfolioController.getAllocation.bind(portfolioController);
  const boundGetPerformance = portfolioController.getPerformance.bind(portfolioController);
  const boundGetComparison = portfolioController.getComparison.bind(portfolioController);
  const boundGetDetails = portfolioController.getDetails.bind(portfolioController);

  // Register routes
  app.get('/api/portfolio/summary', boundGetSummary);
  app.get('/api/portfolio/capital-gains', boundGetCapitalGains);
  app.get('/api/portfolio/allocation', boundGetAllocation);
  app.get('/api/portfolio/performance', boundGetPerformance);
  app.get('/api/portfolio/comparison', boundGetComparison);
  app.get('/api/portfolio/details', boundGetDetails);
}

module.exports = { setupPortfolioRoutes };
