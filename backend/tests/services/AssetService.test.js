/**
 * AssetService Tests
 * 
 * Tests business logic without HTTP layer
 */

const AssetService = require('../../src/services/AssetService');
const AssetRepository = require('../../src/repositories/AssetRepository');
const TransactionRepository = require('../../src/repositories/TransactionRepository');

let db;
let assetService;
let assetRepository;
let transactionRepository;

describe('AssetService', () => {
  beforeAll(async () => {
    // Use global test database from setup.js
    db = global.testDb;

    assetRepository = new AssetRepository(db);
    transactionRepository = new TransactionRepository(db);
    assetService = new AssetService(assetRepository, transactionRepository);
  });

  beforeEach(async () => {
    // Clear collections before each test
    await db.collection('assets').deleteMany({});
    await db.collection('transactions').deleteMany({});
  });

  describe('create()', () => {
    it('should create a stock asset with calculated value', async () => {
      const asset = await assetService.create({
        name: 'Apple Stock',
        type: 'Stock',
        metadata: {
          quantity: 10,
          stockValueUSD: 150,
          usdToINRRate: 83
        }
      });

      expect(asset.id).toBeDefined();
      expect(asset.name).toBe('Apple Stock');
      expect(asset.type).toBe('Stock');
      expect(asset.currentValue).toBe(10 * 150 * 83); // 124500
      expect(asset.status).toBe('Active');

      // Verify transaction was created
      const transactions = await transactionRepository.findByAsset(asset.id);
      expect(transactions).toHaveLength(1);
      expect(transactions[0].amount).toBe(124500);
      expect(transactions[0].description).toBe('Initial investment');
    });

    it('should create a mutual fund asset with calculated value', async () => {
      const asset = await assetService.create({
        name: 'HDFC Growth Fund',
        type: 'Mutual Fund',
        metadata: {
          units: 100,
          nav: 250
        }
      });

      expect(asset.currentValue).toBe(100 * 250); // 25000
      expect(asset.status).toBe('Active');

      // Verify transaction
      const transactions = await transactionRepository.findByAsset(asset.id);
      expect(transactions[0].amount).toBe(25000);
    });

    it('should throw error if required fields missing', async () => {
      await expect(
        assetService.create({
          name: 'Test Asset',
          type: 'Stock'
          // missing metadata
        })
      ).rejects.toThrow();
    });

    it('should throw error if stock metadata incomplete', async () => {
      await expect(
        assetService.create({
          name: 'Apple Stock',
          type: 'Stock',
          metadata: {
            quantity: 10
            // missing stockValueUSD and usdToINRRate
          }
        })
      ).rejects.toThrow();
    });
  });

  describe('getAsset()', () => {
    it('should return asset by id', async () => {
      const created = await assetService.create({
        name: 'Test Asset',
        type: 'Mutual Fund',
        metadata: { units: 50, nav: 100 }
      });

      const asset = await assetService.getAsset(created.id);

      expect(asset).toBeDefined();
      expect(asset.id).toBe(created.id);
      expect(asset.name).toBe('Test Asset');
    });

    it('should return null for non-existent asset', async () => {
      const asset = await assetService.getAsset('nonexistent');
      expect(asset).toBeNull();
    });
  });

  describe('updateAsset()', () => {
    it('should update asset name', async () => {
      const asset = await assetService.create({
        name: 'Old Name',
        type: 'Mutual Fund',
        metadata: { units: 50, nav: 100 }
      });

      const updated = await assetService.updateAsset(asset.id, {
        name: 'New Name',
        type: 'Mutual Fund',
        metadata: { units: 50, nav: 100 }
      });

      expect(updated.name).toBe('New Name');
    });

    it('should throw error if asset not found', async () => {
      await expect(
        assetService.updateAsset('nonexistent', { name: 'New Name' })
      ).rejects.toThrow('Asset not found');
    });

    it('should create transaction on FD status change', async () => {
      const asset = await assetService.create({
        name: 'Test FD',
        type: 'Fixed Deposit',
        metadata: { amount: 50000, status: 'Active' },
        amount: 50000
      });

      const initialTxCount = await transactionRepository.count({ assetId: new (require('mongodb')).ObjectId(asset.id) });

      await assetService.updateAsset(asset.id, {
        name: 'Test FD',
        type: 'Fixed Deposit',
        metadata: { amount: 50000, status: 'Closed' }
      });

      const finalTxCount = await transactionRepository.count({ assetId: new (require('mongodb')).ObjectId(asset.id) });
      
      // Should have created a new transaction
      expect(finalTxCount).toBe(initialTxCount + 1);
    });
  });

  describe('deleteAsset()', () => {
    it('should soft delete asset', async () => {
      const asset = await assetService.create({
        name: 'Test Asset',
        type: 'Mutual Fund',
        metadata: { units: 50, nav: 100 }
      });

      const deleted = await assetService.deleteAsset(asset.id);

      expect(deleted.status).toBe('Deleted');

      // Asset should still exist but be marked deleted
      const retrieved = await assetService.getAsset(asset.id);
      expect(retrieved.status).toBe('Deleted');
    });

    it('should throw error when deleting non-existent asset', async () => {
      await expect(
        assetService.deleteAsset('nonexistent')
      ).rejects.toThrow('Asset not found');
    });
  });

  describe('permanentlyDeleteAsset()', () => {
    it('should permanently delete asset and transactions', async () => {
      const asset = await assetService.create({
        name: 'Test Asset',
        type: 'Mutual Fund',
        metadata: { units: 50, nav: 100 }
      });

      // Add another transaction with correct ObjectId
      const { ObjectId } = require('mongodb');
      await transactionRepository.create({
        assetId: new ObjectId(asset.id),
        type: 'Credit',
        amount: 5000,
        date: new Date(),
        description: 'Additional purchase'
      });

      const result = await assetService.permanentlyDeleteAsset(asset.id);

      expect(result.message).toBe('Asset permanently deleted');
      expect(result.deletedTransactions).toBe(2); // initial + additional

      // Asset should no longer exist
      const retrieved = await assetService.getAsset(asset.id);
      expect(retrieved).toBeNull();
    });
  });

  describe('getAssetsByType()', () => {
    it('should return all assets of specified type', async () => {
      await assetService.create({
        name: 'Stock 1',
        type: 'Stock',
        metadata: { quantity: 5, stockValueUSD: 100, usdToINRRate: 83 }
      });

      await assetService.create({
        name: 'Stock 2',
        type: 'Stock',
        metadata: { quantity: 10, stockValueUSD: 150, usdToINRRate: 83 }
      });

      await assetService.create({
        name: 'MF 1',
        type: 'Mutual Fund',
        metadata: { units: 50, nav: 100 }
      });

      const stocks = await assetService.getAssetsByType('Stock');
      expect(stocks).toHaveLength(2);
      expect(stocks.every(a => a.type === 'Stock')).toBe(true);
    });
  });

  describe('getTotalValue()', () => {
    it('should calculate portfolio total value', async () => {
      await assetService.create({
        name: 'Asset 1',
        type: 'Mutual Fund',
        metadata: { units: 50, nav: 100 } // 5000
      });

      await assetService.create({
        name: 'Asset 2',
        type: 'Mutual Fund',
        metadata: { units: 100, nav: 100 } // 10000
      });

      const total = await assetService.getTotalValue();
      expect(total).toBe(15000);
    });
  });

  describe('getPortfolioSummary()', () => {
    it('should return complete portfolio summary', async () => {
      await assetService.create({
        name: 'Asset 1',
        type: 'Stock',
        metadata: { quantity: 5, stockValueUSD: 100, usdToINRRate: 83 } // 41500
      });

      await assetService.create({
        name: 'Asset 2',
        type: 'Mutual Fund',
        metadata: { units: 50, nav: 100 } // 5000
      });

      const summary = await assetService.getPortfolioSummary();

      expect(summary.totalValue).toBe(46500);
      expect(summary.totalAssets).toBe(2);
      expect(summary.assets).toHaveLength(2);
      expect(summary.transactions).toBeDefined();
      expect(summary.distribution).toBeDefined();
    });
  });

  describe('getChartData()', () => {
    it('should return asset historical data', async () => {
      const asset = await assetService.create({
        name: 'Test Asset',
        type: 'Mutual Fund',
        metadata: { units: 50, nav: 100 },
        date: new Date('2024-01-01')
      });

      const data = await assetService.getChartData(asset.id);

      expect(data).toBeDefined();
      expect(typeof data).toBe('object');
    });

    it('should return portfolio historical data', async () => {
      await assetService.create({
        name: 'Asset 1',
        type: 'Mutual Fund',
        metadata: { units: 50, nav: 100 },
        date: new Date('2024-01-01')
      });

      const data = await assetService.getChartData();

      expect(data).toBeDefined();
      expect(typeof data).toBe('object');
    });
  });
});
