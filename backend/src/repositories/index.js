/**
 * Repository exports
 * Makes it easy to import all repositories
 */

const BaseRepository = require('./BaseRepository');
const AssetRepository = require('./AssetRepository');
const TransactionRepository = require('./TransactionRepository');

module.exports = {
  BaseRepository,
  AssetRepository,
  TransactionRepository
};
