/**
 * TransactionService Tests
 * 
 * Tests transaction business logic
 */

const TransactionService = require('../../src/services/TransactionService');
const AssetRepository = require('../../src/repositories/AssetRepository');
const TransactionRepository = require('../../src/repositories/TransactionRepository');
const { ObjectId } = require('mongodb');

let db;
let transactionService;
let assetRepository;
let transactionRepository;

describe('TransactionService', () => {
  beforeAll(async () => {
    // Use global test database from setup.js
    db = global.testDb;

    assetRepository = new AssetRepository(db);
    transactionRepository = new TransactionRepository(db);
    transactionService = new TransactionService(transactionRepository, assetRepository);
  });

  beforeEach(async () => {
    // Clear collections before each test
    await db.collection('assets').deleteMany({});
    await db.collection('transactions').deleteMany({});
  });

  describe('create()', () => {
    it('should create a credit transaction and update asset value', async () => {
      const asset = await assetRepository.create({
        name: 'Test Stock',
        type: 'Stock',
        currentValue: 10000,
        metadata: { quantity: 100, stockValueUSD: 100, usdToINRRate: 83 }
      });

      const transaction = await transactionService.create(
        asset.id,
        'Credit',
        5000,
        'Additional investment'
      );

      expect(transaction.type).toBe('Credit');
      expect(transaction.amount).toBe(5000);
      expect(transaction.valueChange).toBe(5000);
      expect(transaction.description).toBe('Additional investment');

      const updatedAsset = await assetRepository.findById(asset.id);
      expect(updatedAsset.currentValue).toBe(15000);
    });

    it('should create a debit transaction and update asset value', async () => {
      const asset = await assetRepository.create({
        name: 'Test Stock',
        type: 'Stock',
        currentValue: 10000,
        metadata: { quantity: 100, stockValueUSD: 100, usdToINRRate: 83 }
      });

      const transaction = await transactionService.create(
        asset.id,
        'Debit',
        3000,
        'Partial withdrawal'
      );

      expect(transaction.type).toBe('Debit');
      expect(transaction.amount).toBe(3000);
      expect(transaction.valueChange).toBe(-3000);

      const updatedAsset = await assetRepository.findById(asset.id);
      expect(updatedAsset.currentValue).toBe(7000);
    });

    it('should create an update transaction and set asset value', async () => {
      const asset = await assetRepository.create({
        name: 'Test Stock',
        type: 'Stock',
        currentValue: 10000,
        metadata: { quantity: 100, stockValueUSD: 100, usdToINRRate: 83 }
      });

      const transaction = await transactionService.create(
        asset.id,
        'Update',
        25000,
        'Portfolio revaluation'
      );

      expect(transaction.type).toBe('Update');
      expect(transaction.amount).toBe(25000);
      expect(transaction.valueChange).toBe(15000);

      const updatedAsset = await assetRepository.findById(asset.id);
      expect(updatedAsset.currentValue).toBe(25000);
    });

    it('should throw error for missing assetId', async () => {
      await expect(transactionService.create(null, 'Credit', 5000))
        .rejects
        .toThrow('Missing required fields');
    });

    it('should throw error for missing type', async () => {
      const assetId = new ObjectId().toHexString();
      await expect(transactionService.create(assetId, null, 5000))
        .rejects
        .toThrow('Missing required fields');
    });

    it('should throw error for missing amount', async () => {
      const assetId = new ObjectId().toHexString();
      await expect(transactionService.create(assetId, 'Credit', null))
        .rejects
        .toThrow('Missing required fields');
    });

    it('should throw error for invalid transaction type', async () => {
      const asset = await assetRepository.create({
        name: 'Test Stock',
        type: 'Stock',
        currentValue: 10000,
        metadata: { quantity: 100, stockValueUSD: 100, usdToINRRate: 83 }
      });

      await expect(transactionService.create(asset.id, 'InvalidType', 5000))
        .rejects
        .toThrow('Invalid transaction type');
    });

    it('should throw error for negative amount', async () => {
      const asset = await assetRepository.create({
        name: 'Test Stock',
        type: 'Stock',
        currentValue: 10000,
        metadata: { quantity: 100, stockValueUSD: 100, usdToINRRate: 83 }
      });

      await expect(transactionService.create(asset.id, 'Credit', -5000))
        .rejects
        .toThrow('Amount must be a non-negative number');
    });

    it('should throw error for non-existent asset', async () => {
      const fakeId = new ObjectId().toHexString();
      await expect(transactionService.create(fakeId, 'Credit', 5000))
        .rejects
        .toThrow('Asset not found');
    });

    it('should accept both hex string and ObjectId formats', async () => {
      const asset = await assetRepository.create({
        name: 'Test Stock',
        type: 'Stock',
        currentValue: 10000,
        metadata: { quantity: 100, stockValueUSD: 100, usdToINRRate: 83 }
      });

      // Test with hex string (asset.id)
      const tx1 = await transactionService.create(asset.id, 'Credit', 1000);
      expect(tx1.type).toBe('Credit');

      // Test with ObjectId object
      const assetObj = new ObjectId(asset.id);
      const tx2 = await transactionService.create(assetObj, 'Credit', 1000);
      expect(tx2.type).toBe('Credit');
    });
  });

  describe('delete()', () => {
    it('should delete transaction and reverse asset value', async () => {
      const asset = await assetRepository.create({
        name: 'Test Stock',
        type: 'Stock',
        currentValue: 10000,
        metadata: { quantity: 100, stockValueUSD: 100, usdToINRRate: 83 }
      });

      const transaction = await transactionService.create(asset.id, 'Credit', 5000);

      let updatedAsset = await assetRepository.findById(asset.id);
      expect(updatedAsset.currentValue).toBe(15000);

      const result = await transactionService.delete(transaction.id);

      expect(result.message).toBe('Transaction deleted successfully');
      expect(result.reversedAmount).toBe(-5000);

      updatedAsset = await assetRepository.findById(asset.id);
      expect(updatedAsset.currentValue).toBe(10000);

      const deletedTransaction = await transactionRepository.findById(transaction.id);
      expect(deletedTransaction).toBeNull();
    });

    it('should reverse debit transaction', async () => {
      const asset = await assetRepository.create({
        name: 'Test Stock',
        type: 'Stock',
        currentValue: 10000,
        metadata: { quantity: 100, stockValueUSD: 100, usdToINRRate: 83 }
      });

      const transaction = await transactionService.create(asset.id, 'Debit', 3000);

      let updatedAsset = await assetRepository.findById(asset.id);
      expect(updatedAsset.currentValue).toBe(7000);

      const result = await transactionService.delete(transaction.id);

      expect(result.reversedAmount).toBe(3000);

      updatedAsset = await assetRepository.findById(asset.id);
      expect(updatedAsset.currentValue).toBe(10000);
    });

    it('should throw error for non-existent transaction', async () => {
      const fakeId = new ObjectId().toHexString();
      await expect(transactionService.delete(fakeId))
        .rejects
        .toThrow('Transaction not found');
    });
  });

  describe('getTransactionsByAsset()', () => {
    it('should return all transactions for an asset', async () => {
      const asset = await assetRepository.create({
        name: 'Test Stock',
        type: 'Stock',
        currentValue: 10000,
        metadata: { quantity: 100, stockValueUSD: 100, usdToINRRate: 83 }
      });

      await transactionService.create(asset.id, 'Credit', 5000);
      await transactionService.create(asset.id, 'Debit', 2000);
      await transactionService.create(asset.id, 'Update', 20000);

      const transactions = await transactionService.getTransactionsByAsset(asset.id);

      expect(transactions).toHaveLength(3);
      // Check that all transaction types are present (order may vary)
      const types = transactions.map(t => t.type);
      expect(types).toContain('Credit');
      expect(types).toContain('Debit');
      expect(types).toContain('Update');
    });

    it('should return empty array for asset with no transactions', async () => {
      const asset = await assetRepository.create({
        name: 'Test Stock',
        type: 'Stock',
        currentValue: 10000,
        metadata: { quantity: 100, stockValueUSD: 100, usdToINRRate: 83 }
      });

      const transactions = await transactionService.getTransactionsByAsset(asset.id);
      expect(transactions).toHaveLength(0);
    });
  });

  describe('getTransactionById()', () => {
    it('should return transaction by ID', async () => {
      const asset = await assetRepository.create({
        name: 'Test Stock',
        type: 'Stock',
        currentValue: 10000,
        metadata: { quantity: 100, stockValueUSD: 100, usdToINRRate: 83 }
      });

      const transaction = await transactionService.create(
        asset.id,
        'Credit',
        5000,
        'Test transaction'
      );

      const retrieved = await transactionService.getTransactionById(transaction.id);

      expect(retrieved.id).toBe(transaction.id);
      expect(retrieved.description).toBe('Test transaction');
    });

    it('should return null for non-existent transaction', async () => {
      const fakeId = new ObjectId().toHexString();
      const retrieved = await transactionService.getTransactionById(fakeId);

      expect(retrieved).toBeNull();
    });
  });

  describe('getTransactionHistory()', () => {
    it('should return transactions sorted by date (newest first)', async () => {
      const asset = await assetRepository.create({
        name: 'Test Stock',
        type: 'Stock',
        currentValue: 10000,
        metadata: { quantity: 100, stockValueUSD: 100, usdToINRRate: 83 }
      });

      const date1 = new Date('2024-01-01');
      const date2 = new Date('2024-01-02');
      const date3 = new Date('2024-01-03');

      await transactionService.create(asset.id, 'Credit', 5000, 'First', date1);
      await transactionService.create(asset.id, 'Credit', 3000, 'Second', date3);
      await transactionService.create(asset.id, 'Debit', 1000, 'Third', date2);

      const history = await transactionService.getTransactionHistory(asset.id);

      expect(history).toHaveLength(3);
      expect(new Date(history[0].date).getTime()).toBe(date3.getTime());
      expect(new Date(history[1].date).getTime()).toBe(date2.getTime());
      expect(new Date(history[2].date).getTime()).toBe(date1.getTime());
    });

    it('should respect limit parameter', async () => {
      const asset = await assetRepository.create({
        name: 'Test Stock',
        type: 'Stock',
        currentValue: 10000,
        metadata: { quantity: 100, stockValueUSD: 100, usdToINRRate: 83 }
      });

      await transactionService.create(asset.id, 'Credit', 5000);
      await transactionService.create(asset.id, 'Credit', 3000);
      await transactionService.create(asset.id, 'Debit', 1000);

      const history = await transactionService.getTransactionHistory(asset.id, 2);

      expect(history).toHaveLength(2);
    });
  });

  describe('getValueChangeSummary()', () => {
    it('should calculate total credits, debits, and net change', async () => {
      const asset = await assetRepository.create({
        name: 'Test Stock',
        type: 'Stock',
        currentValue: 10000,
        metadata: { quantity: 100, stockValueUSD: 100, usdToINRRate: 83 }
      });

      await transactionService.create(asset.id, 'Credit', 5000);
      await transactionService.create(asset.id, 'Credit', 3000);
      await transactionService.create(asset.id, 'Debit', 2000);

      const summary = await transactionService.getValueChangeSummary(asset.id);

      expect(summary.totalCredits).toBe(8000);
      expect(summary.totalDebits).toBe(2000);
      expect(summary.netChange).toBe(6000);
      expect(summary.transactionCount).toBe(3);
    });

    it('should handle update transactions in summary', async () => {
      const asset = await assetRepository.create({
        name: 'Test Stock',
        type: 'Stock',
        currentValue: 10000,
        metadata: { quantity: 100, stockValueUSD: 100, usdToINRRate: 83 }
      });

      await transactionService.create(asset.id, 'Credit', 5000);
      await transactionService.create(asset.id, 'Update', 25000);

      const summary = await transactionService.getValueChangeSummary(asset.id);

      expect(summary.totalCredits).toBe(5000);
      expect(summary.totalUpdates).toBe(1);
      expect(summary.netChange).toBe(15000);
    });
  });

  describe('getAllTransactions()', () => {
    it('should return all transactions', async () => {
      const asset1 = await assetRepository.create({
        name: 'Stock 1',
        type: 'Stock',
        currentValue: 10000,
        metadata: { quantity: 100, stockValueUSD: 100, usdToINRRate: 83 }
      });

      const asset2 = await assetRepository.create({
        name: 'Stock 2',
        type: 'Stock',
        currentValue: 20000,
        metadata: { quantity: 200, stockValueUSD: 100, usdToINRRate: 83 }
      });

      await transactionService.create(asset1.id, 'Credit', 5000);
      await transactionService.create(asset2.id, 'Debit', 3000);

      const allTransactions = await transactionService.getAllTransactions();

      expect(allTransactions).toHaveLength(2);
    });
  });
});
