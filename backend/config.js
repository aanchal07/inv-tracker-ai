/**
 * Configuration Management
 * Handles environment-based settings and data protection
 */

const config = {
  // Environment settings
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: process.env.PORT || 3000,
  
  // Database configuration
  database: {
    name: process.env.NODE_ENV === 'test' ? 'inv_tracker_test' : 
          process.env.NODE_ENV === 'production' ? 'investment-tracker' : 
          'inv_tracker_dev',
    url: process.env.MONGODB_URL || 'mongodb://localhost:27017'
  },
  
  // Data protection settings
  dataProtection: {
    enabled: process.env.NODE_ENV !== 'test', // Disable protection in test env
    maxDeleteOperationsPerHour: 10,
    requireConfirmationForBulkDelete: true,
    backupBeforeDestructiveOps: true
  },
  
  // API configuration
  apis: {
    finazon: {
      apiKey: process.env.FINAZON_API_KEY || 'demo_key',
      baseUrl: 'https://api.finazon.io/v1.2'
    },
    exchangeRate: {
      apiKey: process.env.EXCHANGE_RATE_API_KEY || 'demo_key',
      baseUrl: 'https://api.exchangerate-api.com/v4'
    }
  },
  
  // Development helpers
  isDevelopment: () => config.NODE_ENV === 'development',
  isProduction: () => config.NODE_ENV === 'production',
  isTest: () => config.NODE_ENV === 'test'
};

module.exports = config;
