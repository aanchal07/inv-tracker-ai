/**
 * Data Protection Service
 * Handles backups, restoration, and safe testing practices
 */

const fs = require('fs').promises;
const path = require('path');
const config = require('../config');

class DataProtectionService {
  constructor(db) {
    this.db = db;
    this.backupDir = path.join(__dirname, '../backups');
    this.deleteOperations = new Map(); // Track delete operations per hour
  }

  /**
   * Initialize the service (create backup directory)
   */
  async initialize() {
    try {
      await fs.mkdir(this.backupDir, { recursive: true });
      console.log('✅ Data Protection Service initialized');
    } catch (error) {
      console.error('❌ Failed to initialize Data Protection Service:', error);
    }
  }

  /**
   * Create a full backup of all data
   * @param {string} reason - Reason for backup
   * @returns {string} Backup filename
   */
  async createBackup(reason = 'manual') {
    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `backup_${timestamp}_${reason}.json`;
      const filepath = path.join(this.backupDir, filename);

      // Get all collections
      const assets = await this.db.collection('assets').find({}).toArray();
      const transactions = await this.db.collection('transactions').find({}).toArray();
      const config = await this.db.collection('config').find({}).toArray();

      const backupData = {
        metadata: {
          timestamp: new Date().toISOString(),
          reason,
          version: '1.0',
          collections: ['assets', 'transactions', 'config']
        },
        data: {
          assets,
          transactions,
          config
        }
      };

      await fs.writeFile(filepath, JSON.stringify(backupData, null, 2));
      console.log(`✅ Backup created: ${filename}`);
      return filename;
    } catch (error) {
      console.error('❌ Backup creation failed:', error);
      throw new Error(`Failed to create backup: ${error.message}`);
    }
  }

  /**
   * Restore data from backup
   * @param {string} filename - Backup filename
   * @returns {Object} Restoration summary
   */
  async restoreFromBackup(filename) {
    try {
      const filepath = path.join(this.backupDir, filename);
      const backupContent = await fs.readFile(filepath, 'utf8');
      const backupData = JSON.parse(backupContent);

      // Validate backup structure
      if (!backupData.data || !backupData.metadata) {
        throw new Error('Invalid backup file structure');
      }

      const summary = {
        restored: {},
        timestamp: new Date().toISOString()
      };

      // Restore each collection
      for (const [collectionName, data] of Object.entries(backupData.data)) {
        if (data && Array.isArray(data)) {
          // Clear existing data
          await this.db.collection(collectionName).deleteMany({});
          
          // Insert backup data
          if (data.length > 0) {
            await this.db.collection(collectionName).insertMany(data);
          }
          
          summary.restored[collectionName] = data.length;
          console.log(`✅ Restored ${data.length} records to ${collectionName}`);
        }
      }

      return summary;
    } catch (error) {
      console.error('❌ Restoration failed:', error);
      throw new Error(`Failed to restore backup: ${error.message}`);
    }
  }

  /**
   * List available backups
   * @returns {Array} List of backup files with metadata
   */
  async listBackups() {
    try {
      const files = await fs.readdir(this.backupDir);
      const backups = [];

      for (const file of files) {
        if (file.endsWith('.json')) {
          const filepath = path.join(this.backupDir, file);
          const stats = await fs.stat(filepath);
          
          try {
            const content = await fs.readFile(filepath, 'utf8');
            const data = JSON.parse(content);
            
            backups.push({
              filename: file,
              size: stats.size,
              created: stats.mtime,
              reason: data.metadata?.reason || 'unknown',
              collections: data.metadata?.collections || [],
              recordCount: this.calculateRecordCount(data.data)
            });
          } catch (parseError) {
            // Skip invalid backup files
            console.warn(`⚠️ Invalid backup file: ${file}`);
          }
        }
      }

      return backups.sort((a, b) => new Date(b.created) - new Date(a.created));
    } catch (error) {
      console.error('❌ Failed to list backups:', error);
      return [];
    }
  }

  /**
   * Calculate total record count in backup
   * @param {Object} data - Backup data
   * @returns {number} Total records
   */
  calculateRecordCount(data) {
    let total = 0;
    for (const collection of Object.values(data)) {
      if (Array.isArray(collection)) {
        total += collection.length;
      }
    }
    return total;
  }

  /**
   * Check if destructive operation is allowed
   * @param {string} operation - Operation type ('delete', 'clear', etc.)
   * @param {number} affectedCount - Number of records affected
   * @returns {boolean} Whether operation is allowed
   */
  async checkDestructiveOperation(operation, affectedCount = 0) {
    if (!config.dataProtection.enabled) {
      return true; // Allow all operations in test environment
    }

    const hour = new Date().getHours();
    const key = `${operation}_${hour}`;
    const currentCount = this.deleteOperations.get(key) || 0;

    // Check rate limits
    if (currentCount >= config.dataProtection.maxDeleteOperationsPerHour) {
      throw new Error(`Rate limit exceeded: Maximum ${config.dataProtection.maxDeleteOperationsPerHour} ${operation} operations per hour`);
    }

    // Create backup before destructive operations
    if (config.dataProtection.backupBeforeDestructiveOps && affectedCount > 0) {
      await this.createBackup(`before_${operation}`);
    }

    // Increment operation counter
    this.deleteOperations.set(key, currentCount + 1);

    return true;
  }

  /**
   * Generate test data for safe development
   * @returns {Object} Generated test data
   */
  async generateTestData() {
    const testAssets = [
      {
        name: 'TEST-FD-001',
        type: 'Fixed Deposit',
        date: new Date('2024-01-15'),
        maturityDate: new Date('2026-01-15'),
        interestRate: 7.5,
        maturityAmount: 115000,
        amount: 100000,
        status: 'Active',
        metadata: { isTestData: true }
      },
      {
        name: 'TEST-STOCK-001',
        type: 'Stock',
        date: new Date('2024-02-01'),
        ticker: 'AAPL',
        units: 10,
        amount: 1500,
        status: 'Active',
        metadata: { isTestData: true }
      },
      {
        name: 'TEST-FD-002',
        type: 'Fixed Deposit',
        date: new Date('2023-06-01'),
        maturityDate: new Date('2023-12-01'),
        interestRate: 6.8,
        maturityAmount: 103400,
        amount: 100000,
        status: 'Closed',
        metadata: { isTestData: true }
      }
    ];

    const testTransactions = testAssets.map((asset, index) => ({
      assetId: `test_asset_${index + 1}`,
      amount: asset.amount,
      date: asset.date,
      type: 'buy',
      description: `Initial investment for ${asset.name}`,
      metadata: { isTestData: true }
    }));

    return { assets: testAssets, transactions: testTransactions };
  }

  /**
   * Clean up test data
   * @returns {Object} Cleanup summary
   */
  async cleanupTestData() {
    try {
      const assetsDeleted = await this.db.collection('assets').deleteMany({ 'metadata.isTestData': true });
      const transactionsDeleted = await this.db.collection('transactions').deleteMany({ 'metadata.isTestData': true });

      return {
        assetsDeleted: assetsDeleted.deletedCount,
        transactionsDeleted: transactionsDeleted.deletedCount
      };
    } catch (error) {
      console.error('❌ Failed to cleanup test data:', error);
      throw error;
    }
  }

  /**
   * Switch to test mode (use test database)
   */
  async switchToTestMode() {
    if (config.isProduction()) {
      throw new Error('Cannot switch to test mode in production environment');
    }
    
    console.log('🧪 Switching to test mode...');
    // This would typically involve switching database connections
    // For now, we'll just generate test data in the current DB
    const testData = await this.generateTestData();
    
    // Clear existing data and insert test data
    await this.db.collection('assets').deleteMany({ 'metadata.isTestData': { $ne: true } });
    await this.db.collection('transactions').deleteMany({ 'metadata.isTestData': { $ne: true } });
    
    await this.db.collection('assets').insertMany(testData.assets);
    await this.db.collection('transactions').insertMany(testData.transactions);
    
    console.log('✅ Test mode activated with sample data');
    return testData;
  }
}

module.exports = DataProtectionService;
