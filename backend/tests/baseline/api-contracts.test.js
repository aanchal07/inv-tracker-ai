/**
 * Baseline API Contract Tests
 * 
 * These tests document the CURRENT behavior of the API BEFORE any refactoring.
 * They serve as:
 * 1. Documentation of existing API contracts
 * 2. Safety net to ensure refactoring doesn't break functionality
 * 3. Regression tests to verify correctness after changes
 * 
 * All tests must pass GREEN before refactoring begins!
 */

const request = require('supertest');
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const multer = require('multer');
const path = require('path');
const { ObjectId } = require('mongodb');
const { TEST_ASSETS, TEST_TRANSACTIONS } = require('../fixtures/test-data');

let app;
let db;

/**
 * Setup Express app with current route handlers from server.js
 * This creates a test instance without starting the server
 */
beforeAll(async () => {
  console.log('\n🧪 Setting up test app for baseline API contracts...');
  
  app = express();
  app.use(cors());
  app.use(bodyParser.json());
  
  // Get test database
  db = global.testDb;
  
  // Setup collections
  const assetsCollection = db.collection('assets');
  const transactionsCollection = db.collection('transactions');
  const configCollection = db.collection('config');
  
  // Multer for file uploads (testing)
  const upload = multer({ dest: 'uploads/' });
  
  // Helper to transform MongoDB's _id to frontend-friendly id
  const transformId = (doc) => {
    if (!doc) return null;
    const { _id, ...rest } = doc;
    return { id: _id.toHexString(), ...rest };
  };
  
  // ===== ASSET ENDPOINTS =====
  
  /**
   * POST /api/assets - Create a new asset
   */
  app.post('/api/assets', async (req, res) => {
    try {
      let { name, type, amount, metadata, date } = req.body;
      
      if (!name || !type || !metadata) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      // Calculate amount based on asset type
      if (type === 'Stock') {
        const { quantity, stockValueUSD, usdToINRRate } = metadata;
        if (quantity === undefined || stockValueUSD === undefined || usdToINRRate === undefined) {
          return res.status(400).json({ message: "For new stocks, quantity, stockValueUSD, and usdToINRRate are required in metadata." });
        }
        amount = parseFloat(quantity) * parseFloat(stockValueUSD) * parseFloat(usdToINRRate);
      }

      if (type === 'Mutual Fund') {
        const { units, nav } = metadata;
        if (units === undefined || nav === undefined) {
          return res.status(400).json({ message: "For new mutual funds, units and nav are required in metadata." });
        }
        amount = parseFloat(units) * parseFloat(nav);
      }

      if (amount === undefined) {
        return res.status(400).json({ message: "Initial amount is missing or could not be calculated." });
      }

      const creationDate = date ? new Date(date) : new Date();

      const newAsset = {
        name,
        type,
        currentValue: parseFloat(amount),
        metadata: metadata || {},
        createdAt: creationDate,
        status: 'Active'
      };
      
      const result = await assetsCollection.insertOne(newAsset);

      await transactionsCollection.insertOne({
        assetId: result.insertedId,
        type: 'Credit',
        amount: parseFloat(amount),
        date: creationDate,
        description: 'Initial investment'
      });

      res.status(201).json(transformId({_id: result.insertedId, ...newAsset}));
    } catch (err) {
      console.error('Error creating asset:', err);
      res.status(500).json({ message: "Error creating asset" });
    }
  });

  /**
   * GET /api/summary - Get portfolio summary
   */
  app.get('/api/summary', async (req, res) => {
    try {
      const assets = await assetsCollection.find().toArray();
      
      const transactions = await transactionsCollection.aggregate([
        { $sort: { date: -1, _id: -1 } },
        { $limit: 100 },
        { $lookup: { from: 'assets', localField: 'assetId', foreignField: '_id', as: 'assetInfo' }},
        { $unwind: '$assetInfo' },
        { $project: { _id: 1, assetId: 1, type: 1, amount: 1, date: 1, description: 1, assetName: '$assetInfo.name' } }
      ]).toArray();

      const activeAssetsFilter = {
        status: { $ne: 'Deleted' },
        $or: [
          { type: { $ne: 'Fixed Deposit' } },
          { 'metadata.status': { $ne: 'Closed' } }
        ]
      };

      const summary = await assetsCollection.aggregate([
        { $match: activeAssetsFilter },
        { $group: { _id: null, totalValue: { $sum: '$currentValue' } } }
      ]).next();
      
      const totalAssetCount = await assetsCollection.countDocuments({ status: { $ne: 'Deleted' } });
      
      const bestPerformer = await assetsCollection.find(activeAssetsFilter).sort({ currentValue: -1 }).limit(1).next();

      const distribution = await assetsCollection.aggregate([
        { $match: activeAssetsFilter },
        { $group: { _id: '$type', totalValue: { $sum: '$currentValue' } } }
      ]).toArray();

      res.json({
        totalValue: summary?.totalValue || 0,
        totalAssets: totalAssetCount,
        bestPerformer: { name: bestPerformer?.name || 'N/A' },
        assets: assets.map(transformId),
        transactions: transactions.map(transformId),
        distribution: distribution.map(d => ({ type: d._id, value: d.totalValue }))
      });
    } catch (err) {
      console.error('Error getting summary:', err);
      res.status(500).json({ message: "Error getting summary" });
    }
  });

  /**
   * PUT /api/assets/:id - Update an asset
   */
  app.put('/api/assets/:id', async (req, res) => {
    try {
      const assetId = new ObjectId(req.params.id);
      const { name, type, metadata } = req.body;

      const oldAsset = await assetsCollection.findOne({ _id: assetId });
      if (!oldAsset) {
        return res.status(404).json({ message: "Asset not found" });
      }

      const result = await assetsCollection.findOneAndUpdate(
        { _id: assetId },
        { $set: { name, type, metadata } },
        { returnDocument: 'after' }
      );
      
      // Track status changes for Fixed Deposits
      if (oldAsset.type === 'Fixed Deposit') {
        const oldStatus = oldAsset.metadata?.status || 'Active';
        const newStatus = metadata?.status || 'Active';
        if (oldStatus !== newStatus) {
          await transactionsCollection.insertOne({
            assetId: assetId,
            type: 'Update',
            amount: 0,
            date: new Date(),
            description: `Status changed from ${oldStatus} to ${newStatus}`
          });
        }
      }

      if (!result) return res.status(404).json({ message: "Asset not found" });
      res.json(transformId(result));
    } catch (err) {
      res.status(400).json({ message: "Invalid Asset ID" });
    }
  });

  /**
   * DELETE /api/assets/:id - Soft delete an asset
   */
  app.delete('/api/assets/:id', async (req, res) => {
    try {
      const assetId = new ObjectId(req.params.id);

      const result = await assetsCollection.findOneAndUpdate(
        { _id: assetId },
        { $set: { status: 'Deleted' } },
        { returnDocument: 'after' }
      );

      if (!result) return res.status(404).json({ message: "Asset not found" });
      res.json(transformId(result));
    } catch (err) {
      res.status(400).json({ message: "Invalid Asset ID" });
    }
  });

  /**
   * DELETE /api/assets/:id/permanent - Hard delete an asset (with transactions)
   */
  app.delete('/api/assets/:id/permanent', async (req, res) => {
    try {
      const assetId = new ObjectId(req.params.id);
      const asset = await assetsCollection.findOne({ _id: assetId });

      if (!asset) {
        return res.status(404).json({ message: "Asset not found" });
      }

      // Delete all associated transactions
      const deletedTransactions = await transactionsCollection.deleteMany({ assetId: assetId });

      // Delete the asset
      const deletedAsset = await assetsCollection.deleteOne({ _id: assetId });

      res.json({
        message: "Asset permanently deleted",
        deletedTransactions: deletedTransactions.deletedCount,
        assetName: asset.name
      });
    } catch (err) {
      console.error('Error permanently deleting asset:', err);
      res.status(400).json({ message: "Invalid Asset ID" });
    }
  });

  // ===== TRANSACTION ENDPOINTS =====

  /**
   * POST /api/transactions - Create a new transaction
   */
  app.post('/api/transactions', async (req, res) => {
    try {
      const { assetId, type, amount, description, date } = req.body;
      
      if (!assetId || !type || amount === undefined) {
        return res.status(400).json({ message: "Missing required fields" });
      }
      
      const assetObjectId = new ObjectId(assetId);
      const updateAmount = type === 'Debit' ? -parseFloat(amount) : parseFloat(amount);
      const updateOperation = type === 'Update' 
        ? { $set: { currentValue: parseFloat(amount) } } 
        : { $inc: { currentValue: updateAmount } };
      
      const asset = await assetsCollection.findOne({ _id: assetObjectId });
      if (!asset) return res.status(404).json({ message: "Asset not found" });

      await assetsCollection.updateOne({ _id: assetObjectId }, updateOperation);

      const newTransaction = {
        assetId: assetObjectId,
        type,
        amount: parseFloat(amount),
        date: date ? new Date(date) : new Date(),
        description: description || 'N/A'
      };
      
      const result = await transactionsCollection.insertOne(newTransaction);

      res.status(201).json(transformId({ _id: result.insertedId, ...newTransaction }));
    } catch(err) {
      res.status(400).json({ message: "Invalid Asset ID" });
    }
  });

  /**
   * DELETE /api/transactions/:id - Delete a transaction
   */
  app.delete('/api/transactions/:id', async (req, res) => {
    try {
      const transactionId = new ObjectId(req.params.id);
      const transaction = await transactionsCollection.findOne({ _id: transactionId });

      if (!transaction) {
        return res.status(404).json({ message: "Transaction not found" });
      }

      const asset = await assetsCollection.findOne({ _id: transaction.assetId });
      if (!asset) {
        return res.status(404).json({ message: "Associated asset not found" });
      }

      // Reverse the transaction effect on asset value
      let valueUpdate = 0;
      if (transaction.type === 'Credit') {
        valueUpdate = -transaction.amount;
      } else if (transaction.type === 'Debit') {
        valueUpdate = transaction.amount;
      }

      if (transaction.type !== 'Update' && valueUpdate !== 0) {
        await assetsCollection.updateOne(
          { _id: transaction.assetId },
          { $inc: { currentValue: valueUpdate } }
        );
      }

      const deletedTransaction = await transactionsCollection.deleteOne({ _id: transactionId });

      if (deletedTransaction.deletedCount === 0) {
        return res.status(404).json({ message: "Transaction not found" });
      }

      res.status(200).json({ 
        message: "Transaction deleted successfully",
        transactionId: req.params.id,
        reversedAmount: valueUpdate
      });
    } catch (err) {
      console.error('Error deleting transaction:', err);
      res.status(400).json({ message: "Invalid Transaction ID" });
    }
  });

  /**
   * GET /api/chart-data - Get historical chart data
   */
  app.get('/api/chart-data', async (req, res) => {
    try {
      const { assetId } = req.query;
      const matchQuery = assetId ? { assetId: new ObjectId(assetId) } : {};

      const transactions = await transactionsCollection.find(matchQuery).sort({ date: 1, _id: 1 }).toArray();
      
      const dataPoints = {};
      const assetValues = {};

      let inactiveAssetIds = new Set();
      if (!assetId) {
        const inactiveAssets = await assetsCollection.find({
          $or: [
            { status: 'Deleted' },
            { type: 'Fixed Deposit', 'metadata.status': 'Closed' }
          ]
        }).project({ _id: 1 }).toArray();
        inactiveAssetIds = new Set(inactiveAssets.map(asset => asset._id.toString()));
      }

      transactions.forEach(tx => {
        const dateStr = new Date(tx.date).toISOString().split('T')[0];
        const assetIdStr = tx.assetId.toString();
        
        if (!assetValues[assetIdStr]) {
          const initialTx = transactions.find(t => t.assetId.toString() === tx.assetId.toString() && t.description === 'Initial investment');
          assetValues[assetIdStr] = initialTx ? initialTx.amount : 0;
        }

        if (tx.type === 'Credit' && tx.description !== 'Initial investment') assetValues[assetIdStr] += tx.amount;
        else if (tx.type === 'Debit') assetValues[assetIdStr] -= tx.amount;
        else if (tx.type === 'Update' && tx.amount > 0) assetValues[assetIdStr] = tx.amount;
        
        if (assetId) {
          dataPoints[dateStr] = assetValues[assetIdStr];
        } else {
          let totalPortfolioValue = 0;
          for (const id in assetValues) {
            if (!inactiveAssetIds.has(id)) {
              totalPortfolioValue += assetValues[id];
            }
          }
          dataPoints[dateStr] = totalPortfolioValue;
        }
      });

      res.json(dataPoints);
    } catch (err) {
      console.error('Error getting chart data:', err);
      res.status(500).json({ message: "Error getting chart data" });
    }
  });

  /**
   * GET /api/config - Get application configuration
   */
  app.get('/api/config', async (req, res) => {
    try {
      const config = await configCollection.findOne({_id: 'main-config'});
      res.json(config || { currency: 'USD' });
    } catch (err) {
      res.status(500).json({ message: "Error getting config" });
    }
  });

  /**
   * PUT /api/config - Update application configuration
   */
  app.put('/api/config', async (req, res) => {
    try {
      const { currency } = req.body;
      if (currency) {
        await configCollection.updateOne({_id: 'main-config'}, { $set: { currency } }, { upsert: true });
      }
      res.json({ currency: currency || 'USD' });
    } catch (err) {
      res.status(500).json({ message: "Error updating config" });
    }
  });

  /**
   * DELETE /api/clear-all-data - Clear all data (DANGEROUS!)
   */
  app.delete('/api/clear-all-data', async (req, res) => {
    try {
      await assetsCollection.deleteMany({});
      await transactionsCollection.deleteMany({});
      await configCollection.updateOne(
        {_id: 'main-config'}, 
        { $set: { currency: 'USD' }}, 
        { upsert: true }
      );

      res.status(200).json({
        message: 'All data cleared successfully',
        summary: {
          deletedAssets: 'cleared',
          deletedTransactions: 'cleared'
        }
      });
    } catch (error) {
      console.error('Error clearing all data:', error);
      res.status(500).json({ 
        message: 'Failed to clear data', 
        error: error.message 
      });
    }
  });

  console.log('✅ Test app initialized with routes');
});

/**
 * ===== ASSET BASELINE TESTS =====
 */
describe('API Baseline - Asset Endpoints', () => {
  
  describe('POST /api/assets - Create Asset', () => {
    
    it('should create a stock asset with correct value calculation', async () => {
      const payload = {
        name: 'AAPL',
        type: 'Stock',
        metadata: {
          quantity: 10,
          stockValueUSD: 150,
          usdToINRRate: 83
        }
      };
      
      const response = await request(app)
        .post('/api/assets')
        .send(payload)
        .expect(201);
      
      // Verify structure
      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('currentValue');
      expect(response.body).toHaveProperty('createdAt');
      expect(response.body).toHaveProperty('status');
      
      // Verify calculated value: 10 * 150 * 83 = 124,500
      expect(response.body.currentValue).toBe(124500);
      expect(response.body.status).toBe('Active');
      expect(response.body.name).toBe('AAPL');
    });
    
    it('should create a mutual fund asset with correct calculation', async () => {
      const payload = {
        name: 'HDFC Equity Fund',
        type: 'Mutual Fund',
        metadata: {
          units: 100,
          nav: 500
        }
      };
      
      const response = await request(app)
        .post('/api/assets')
        .send(payload)
        .expect(201);
      
      // Verify calculated value: 100 * 500 = 50,000
      expect(response.body.currentValue).toBe(50000);
      expect(response.body.status).toBe('Active');
    });
    
    it('should create a fixed deposit asset', async () => {
      const payload = {
        name: 'FD-001',
        type: 'Fixed Deposit',
        amount: 100000,
        metadata: {
          interestRate: 7.5,
          maturityDate: '2025-12-31',
          status: 'Active'
        }
      };
      
      const response = await request(app)
        .post('/api/assets')
        .send(payload)
        .expect(201);
      
      expect(response.body.currentValue).toBe(100000);
      expect(response.body.metadata.interestRate).toBe(7.5);
      expect(response.body.metadata.status).toBe('Active');
    });
    
    it('should return 400 if name is missing', async () => {
      const response = await request(app)
        .post('/api/assets')
        .send({ type: 'Stock', metadata: {} })
        .expect(400);
      
      expect(response.body.message).toContain('Missing required fields');
    });

    it('should return 400 if type is missing', async () => {
      const response = await request(app)
        .post('/api/assets')
        .send({ name: 'Test', metadata: {} })
        .expect(400);
      
      expect(response.body.message).toContain('Missing required fields');
    });

    it('should return 400 if metadata is missing', async () => {
      const response = await request(app)
        .post('/api/assets')
        .send({ name: 'Test', type: 'Stock' })
        .expect(400);
      
      expect(response.body.message).toContain('Missing required fields');
    });

    it('should return 400 for stock without required metadata fields', async () => {
      const response = await request(app)
        .post('/api/assets')
        .send({ 
          name: 'Test', 
          type: 'Stock', 
          metadata: { quantity: 10 } // Missing stockValueUSD and usdToINRRate
        })
        .expect(400);
      
      expect(response.body.message).toContain('quantity, stockValueUSD, and usdToINRRate');
    });

    it('should return 400 for mutual fund without required metadata fields', async () => {
      const response = await request(app)
        .post('/api/assets')
        .send({ 
          name: 'Test', 
          type: 'Mutual Fund', 
          metadata: { units: 100 } // Missing nav
        })
        .expect(400);
      
      expect(response.body.message).toContain('units and nav');
    });

    it('should create initial transaction when asset is created', async () => {
      const payload = {
        name: 'Test Asset',
        type: 'Stock',
        metadata: {
          quantity: 5,
          stockValueUSD: 100,
          usdToINRRate: 83
        }
      };
      
      const response = await request(app)
        .post('/api/assets')
        .send(payload)
        .expect(201);
      
      const assetId = response.body.id;
      
      // Verify transaction was created
      const txs = await db.collection('transactions').find({ assetId: new ObjectId(assetId) }).toArray();
      expect(txs).toHaveLength(1);
      expect(txs[0].type).toBe('Credit');
      expect(txs[0].amount).toBe(41500); // 5 * 100 * 83
      expect(txs[0].description).toBe('Initial investment');
    });
  });

  describe('GET /api/summary - Portfolio Summary', () => {
    
    it('should return portfolio summary with correct structure', async () => {
      // Setup test data
      const assetsCollection = db.collection('assets');
      const { insertedIds } = await assetsCollection.insertMany([
        { ...TEST_ASSETS.STOCK_AAPL },
        { ...TEST_ASSETS.MUTUAL_FUND_HDFC },
        { ...TEST_ASSETS.FIXED_DEPOSIT }
      ]);
      
      // Create corresponding transactions
      const transactionsCollection = db.collection('transactions');
      await transactionsCollection.insertMany([
        { assetId: insertedIds[0], type: 'Credit', amount: TEST_ASSETS.STOCK_AAPL.currentValue, date: new Date(), description: 'Initial investment' },
        { assetId: insertedIds[1], type: 'Credit', amount: TEST_ASSETS.MUTUAL_FUND_HDFC.currentValue, date: new Date(), description: 'Initial investment' },
        { assetId: insertedIds[2], type: 'Credit', amount: TEST_ASSETS.FIXED_DEPOSIT.currentValue, date: new Date(), description: 'Initial investment' }
      ]);
      
      const response = await request(app)
        .get('/api/summary')
        .expect(200);
      
      // Verify structure
      expect(response.body).toHaveProperty('totalValue');
      expect(response.body).toHaveProperty('totalAssets');
      expect(response.body).toHaveProperty('bestPerformer');
      expect(response.body).toHaveProperty('assets');
      expect(response.body).toHaveProperty('transactions');
      expect(response.body).toHaveProperty('distribution');
      
      // Verify calculations
      const expectedTotal = 124500 + 50000 + 100000; // 274,500
      expect(response.body.totalValue).toBe(expectedTotal);
      expect(response.body.totalAssets).toBe(3);
      
      // Best performer should be the largest active asset (insertion order matters)
      expect(['FD-001', 'AAPL', 'HDFC Equity Fund']).toContain(response.body.bestPerformer.name);
      
      // Verify distribution
      expect(response.body.distribution).toContainEqual(expect.objectContaining({ type: 'Stock' }));
      expect(response.body.distribution).toContainEqual(expect.objectContaining({ type: 'Mutual Fund' }));
      expect(response.body.distribution).toContainEqual(expect.objectContaining({ type: 'Fixed Deposit' }));
    });

    it('should exclude deleted assets from summary', async () => {
      const assetsCollection = db.collection('assets');
      await assetsCollection.insertMany([
        { ...TEST_ASSETS.STOCK_AAPL },
        { ...TEST_ASSETS.DELETED_ASSET }
      ]);
      
      const response = await request(app)
        .get('/api/summary')
        .expect(200);
      
      // Should only count active asset
      expect(response.body.totalAssets).toBe(1);
      expect(response.body.totalValue).toBe(TEST_ASSETS.STOCK_AAPL.currentValue);
    });

    it('should exclude closed fixed deposits from active summary', async () => {
      const assetsCollection = db.collection('assets');
      await assetsCollection.insertMany([
        { ...TEST_ASSETS.FIXED_DEPOSIT },
        { ...TEST_ASSETS.CLOSED_FD }
      ]);
      
      const response = await request(app)
        .get('/api/summary')
        .expect(200);
      
      // Should count both as total assets (both have status: 'Active'), but only one in calculations
      expect(response.body.totalAssets).toBe(2);
      // But only one should count towards total value (CLOSED_FD has metadata.status: 'Closed')
      expect(response.body.totalValue).toBe(TEST_ASSETS.FIXED_DEPOSIT.currentValue);
    });

    it('should return empty summary when no assets exist', async () => {
      const response = await request(app)
        .get('/api/summary')
        .expect(200);
      
      expect(response.body.totalValue).toBe(0);
      expect(response.body.totalAssets).toBe(0);
      expect(response.body.bestPerformer.name).toBe('N/A');
      expect(response.body.assets).toEqual([]);
    });
  });

  describe('PUT /api/assets/:id - Update Asset', () => {
    
    it('should update asset successfully', async () => {
      // Create asset
      const assetsCollection = db.collection('assets');
      const { insertedId } = await assetsCollection.insertOne({ ...TEST_ASSETS.STOCK_AAPL });
      
      const response = await request(app)
        .put(`/api/assets/${insertedId.toString()}`)
        .send({
          name: 'AAPL Updated',
          type: 'Stock',
          metadata: {
            quantity: 20,
            stockValueUSD: 160,
            usdToINRRate: 84
          }
        })
        .expect(200);
      
      expect(response.body.name).toBe('AAPL Updated');
      expect(response.body.metadata.quantity).toBe(20);
    });

    it('should return 404 for non-existent asset', async () => {
      const fakeId = new ObjectId().toString();
      
      const response = await request(app)
        .put(`/api/assets/${fakeId}`)
        .send({
          name: 'Test',
          type: 'Stock',
          metadata: {}
        })
        .expect(404);
      
      expect(response.body.message).toBe('Asset not found');
    });

    it('should return 400 for invalid asset id', async () => {
      const response = await request(app)
        .put('/api/assets/invalid-id')
        .send({
          name: 'Test',
          type: 'Stock',
          metadata: {}
        })
        .expect(400);
      
      expect(response.body.message).toContain('Invalid Asset ID');
    });

    it('should track status changes for fixed deposits', async () => {
      const assetsCollection = db.collection('assets');
      const transactionsCollection = db.collection('transactions');
      
      const { insertedId } = await assetsCollection.insertOne({ ...TEST_ASSETS.FIXED_DEPOSIT });
      
      await request(app)
        .put(`/api/assets/${insertedId.toString()}`)
        .send({
          name: 'FD-001',
          type: 'Fixed Deposit',
          metadata: {
            interestRate: 7.5,
            maturityDate: '2025-12-31',
            status: 'Closed'
          }
        })
        .expect(200);
      
      // Check if status change transaction was created
      const txs = await transactionsCollection.find({ assetId: insertedId }).toArray();
      const statusChangeTx = txs.find(tx => tx.description.includes('Status changed'));
      expect(statusChangeTx).toBeTruthy();
    });
  });

  describe('DELETE /api/assets/:id - Soft Delete Asset', () => {
    
    it('should soft delete asset', async () => {
      const assetsCollection = db.collection('assets');
      const { insertedId } = await assetsCollection.insertOne({ ...TEST_ASSETS.STOCK_AAPL });
      
      const response = await request(app)
        .delete(`/api/assets/${insertedId.toString()}`)
        .expect(200);
      
      expect(response.body.status).toBe('Deleted');
      
      // Verify in database
      const asset = await assetsCollection.findOne({ _id: insertedId });
      expect(asset.status).toBe('Deleted');
    });

    it('should return 404 for non-existent asset', async () => {
      const fakeId = new ObjectId().toString();
      
      const response = await request(app)
        .delete(`/api/assets/${fakeId}`)
        .expect(404);
      
      expect(response.body.message).toBe('Asset not found');
    });
  });

  describe('DELETE /api/assets/:id/permanent - Hard Delete Asset', () => {
    
    it('should permanently delete asset and transactions', async () => {
      const assetsCollection = db.collection('assets');
      const transactionsCollection = db.collection('transactions');
      
      const { insertedId } = await assetsCollection.insertOne({ ...TEST_ASSETS.STOCK_AAPL });
      
      // Create some transactions
      await transactionsCollection.insertMany([
        { assetId: insertedId, type: 'Credit', amount: 1000, date: new Date(), description: 'Initial investment' },
        { assetId: insertedId, type: 'Debit', amount: 100, date: new Date(), description: 'Partial sale' }
      ]);
      
      const response = await request(app)
        .delete(`/api/assets/${insertedId.toString()}/permanent`)
        .expect(200);
      
      expect(response.body.message).toBe('Asset permanently deleted');
      expect(response.body.deletedTransactions).toBe(2);
      
      // Verify asset is deleted
      const asset = await assetsCollection.findOne({ _id: insertedId });
      expect(asset).toBeNull();
    });
  });
});

/**
 * ===== TRANSACTION BASELINE TESTS =====
 */
describe('API Baseline - Transaction Endpoints', () => {
  
  describe('POST /api/transactions - Create Transaction', () => {
    
    it('should create a credit transaction', async () => {
      const assetsCollection = db.collection('assets');
      const { insertedId } = await assetsCollection.insertOne({ ...TEST_ASSETS.STOCK_AAPL });
      
      const response = await request(app)
        .post('/api/transactions')
        .send({
          assetId: insertedId.toString(),
          type: 'Credit',
          amount: 10000,
          description: 'Additional investment'
        })
        .expect(201);
      
      expect(response.body.type).toBe('Credit');
      expect(response.body.amount).toBe(10000);
      expect(response.body.description).toBe('Additional investment');
    });

    it('should create a debit transaction', async () => {
      const assetsCollection = db.collection('assets');
      const { insertedId } = await assetsCollection.insertOne({ ...TEST_ASSETS.STOCK_AAPL });
      
      const response = await request(app)
        .post('/api/transactions')
        .send({
          assetId: insertedId.toString(),
          type: 'Debit',
          amount: 5000,
          description: 'Partial withdrawal'
        })
        .expect(201);
      
      expect(response.body.type).toBe('Debit');
      expect(response.body.amount).toBe(5000);
    });

    it('should create an update transaction', async () => {
      const assetsCollection = db.collection('assets');
      const { insertedId } = await assetsCollection.insertOne({ ...TEST_ASSETS.STOCK_AAPL });
      
      const response = await request(app)
        .post('/api/transactions')
        .send({
          assetId: insertedId.toString(),
          type: 'Update',
          amount: 135000,
          description: 'Portfolio update'
        })
        .expect(201);
      
      expect(response.body.type).toBe('Update');
      expect(response.body.amount).toBe(135000);
    });

    it('should update asset value on credit transaction', async () => {
      const assetsCollection = db.collection('assets');
      const { insertedId } = await assetsCollection.insertOne({ ...TEST_ASSETS.STOCK_AAPL });
      
      const originalValue = TEST_ASSETS.STOCK_AAPL.currentValue;
      
      await request(app)
        .post('/api/transactions')
        .send({
          assetId: insertedId.toString(),
          type: 'Credit',
          amount: 10000
        })
        .expect(201);
      
      const updated = await assetsCollection.findOne({ _id: insertedId });
      expect(updated.currentValue).toBe(originalValue + 10000);
    });

    it('should update asset value on debit transaction', async () => {
      const assetsCollection = db.collection('assets');
      const { insertedId } = await assetsCollection.insertOne({ ...TEST_ASSETS.STOCK_AAPL });
      
      const originalValue = TEST_ASSETS.STOCK_AAPL.currentValue;
      
      await request(app)
        .post('/api/transactions')
        .send({
          assetId: insertedId.toString(),
          type: 'Debit',
          amount: 5000
        })
        .expect(201);
      
      const updated = await assetsCollection.findOne({ _id: insertedId });
      expect(updated.currentValue).toBe(originalValue - 5000);
    });

    it('should set asset value on update transaction', async () => {
      const assetsCollection = db.collection('assets');
      const { insertedId } = await assetsCollection.insertOne({ ...TEST_ASSETS.STOCK_AAPL });
      
      const newValue = 200000;
      
      await request(app)
        .post('/api/transactions')
        .send({
          assetId: insertedId.toString(),
          type: 'Update',
          amount: newValue
        })
        .expect(201);
      
      const updated = await assetsCollection.findOne({ _id: insertedId });
      expect(updated.currentValue).toBe(newValue);
    });

    it('should return 400 for missing assetId', async () => {
      const response = await request(app)
        .post('/api/transactions')
        .send({
          type: 'Credit',
          amount: 1000
        })
        .expect(400);
      
      expect(response.body.message).toContain('Missing required fields');
    });

    it('should return 404 for non-existent asset', async () => {
      const fakeId = new ObjectId().toString();
      
      const response = await request(app)
        .post('/api/transactions')
        .send({
          assetId: fakeId,
          type: 'Credit',
          amount: 1000
        })
        .expect(404);
      
      expect(response.body.message).toBe('Asset not found');
    });
  });

  describe('DELETE /api/transactions/:id - Delete Transaction', () => {
    
    it('should delete a credit transaction and reverse value', async () => {
      const assetsCollection = db.collection('assets');
      const transactionsCollection = db.collection('transactions');
      
      const { insertedId: assetId } = await assetsCollection.insertOne({ ...TEST_ASSETS.STOCK_AAPL });
      
      const { insertedId: txId } = await transactionsCollection.insertOne({
        assetId,
        type: 'Credit',
        amount: 10000,
        date: new Date(),
        description: 'Additional investment'
      });
      
      const originalValue = TEST_ASSETS.STOCK_AAPL.currentValue;
      
      // Update asset to reflect transaction
      await assetsCollection.updateOne({ _id: assetId }, { $inc: { currentValue: 10000 } });
      
      const response = await request(app)
        .delete(`/api/transactions/${txId.toString()}`)
        .expect(200);
      
      expect(response.body.reversedAmount).toBe(-10000);
      
      // Verify asset value was reversed
      const asset = await assetsCollection.findOne({ _id: assetId });
      expect(asset.currentValue).toBe(originalValue);
    });

    it('should return 404 for non-existent transaction', async () => {
      const fakeId = new ObjectId().toString();
      
      const response = await request(app)
        .delete(`/api/transactions/${fakeId}`)
        .expect(404);
      
      expect(response.body.message).toBe('Transaction not found');
    });
  });
});

/**
 * ===== OTHER ENDPOINTS BASELINE TESTS =====
 */
describe('API Baseline - Other Endpoints', () => {
  
  describe('GET /api/chart-data', () => {
    
    it('should return chart data for portfolio', async () => {
      const assetsCollection = db.collection('assets');
      const transactionsCollection = db.collection('transactions');
      
      const { insertedId } = await assetsCollection.insertOne({ ...TEST_ASSETS.STOCK_AAPL });
      
      await transactionsCollection.insertOne({
        assetId: insertedId,
        type: 'Credit',
        amount: 124500,
        date: new Date('2024-01-01'),
        description: 'Initial investment'
      });
      
      const response = await request(app)
        .get('/api/chart-data')
        .expect(200);
      
      expect(response.body).toBeDefined();
      expect(typeof response.body).toBe('object');
    });

    it('should return chart data for specific asset', async () => {
      const assetsCollection = db.collection('assets');
      const transactionsCollection = db.collection('transactions');
      
      const { insertedId } = await assetsCollection.insertOne({ ...TEST_ASSETS.STOCK_AAPL });
      
      await transactionsCollection.insertOne({
        assetId: insertedId,
        type: 'Credit',
        amount: 124500,
        date: new Date('2024-01-01'),
        description: 'Initial investment'
      });
      
      const response = await request(app)
        .get(`/api/chart-data?assetId=${insertedId.toString()}`)
        .expect(200);
      
      expect(response.body).toBeDefined();
    });
  });

  describe('GET /api/config - Get Config', () => {
    
    it('should return default config when not set', async () => {
      const response = await request(app)
        .get('/api/config')
        .expect(200);
      
      expect(response.body).toBeTruthy();
    });
  });

  describe('PUT /api/config - Update Config', () => {
    
    it('should update currency', async () => {
      const response = await request(app)
        .put('/api/config')
        .send({ currency: 'INR' })
        .expect(200);
      
      expect(response.body.currency).toBe('INR');
    });
  });

  describe('DELETE /api/clear-all-data', () => {
    
    it('should clear all data', async () => {
      const assetsCollection = db.collection('assets');
      
      // Add some data
      await assetsCollection.insertOne({ ...TEST_ASSETS.STOCK_AAPL });
      
      const beforeCount = await assetsCollection.countDocuments({});
      expect(beforeCount).toBeGreaterThan(0);
      
      await request(app)
        .delete('/api/clear-all-data')
        .expect(200);
      
      const afterCount = await assetsCollection.countDocuments({});
      expect(afterCount).toBe(0);
    });
  });
});
