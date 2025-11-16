/**
 * Service Bootstrap
 * 
 * Initializes all services in the container
 */

const AssetService = require('./AssetService');
const TransactionService = require('./TransactionService');
const PortfolioService = require('./PortfolioService');
const ImportService = require('./ImportService');

/**
 * Bootstrap services into the container
 * @param {Container} container - DI container
 * @param {MongoDB Database} db - MongoDB database instance
 */
function bootstrapServices(container, db) {
  // Asset Service
  container.register('AssetService', (c) => {
    const AssetRepository = require('../repositories/AssetRepository');
    const TransactionRepository = require('../repositories/TransactionRepository');

    const assetRepository = new AssetRepository(db);
    const transactionRepository = new TransactionRepository(db);

    return new AssetService(assetRepository, transactionRepository);
  });

  // Transaction Service
  container.register('TransactionService', (c) => {
    const AssetRepository = require('../repositories/AssetRepository');
    const TransactionRepository = require('../repositories/TransactionRepository');

    const assetRepository = new AssetRepository(db);
    const transactionRepository = new TransactionRepository(db);

    return new TransactionService(transactionRepository, assetRepository);
  });

  // Portfolio Service
  container.register('PortfolioService', (c) => {
    const assetService = c.resolve('AssetService');
    const transactionService = c.resolve('TransactionService');

    return new PortfolioService(assetService, transactionService);
  });

  // Import Service
  container.register('ImportService', (c) => {
    const assetService = c.resolve('AssetService');
    return new ImportService(assetService);
  });

  // Future services will be registered here:
  // - etc.
}

module.exports = { bootstrapServices };
