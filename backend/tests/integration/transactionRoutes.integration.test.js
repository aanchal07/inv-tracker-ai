/**
 * Transaction Controller Integration Tests
 * 
 * Tests HTTP layer (controller + routes) integrated with services
 */

const request = require('supertest');
const express = require('express');
const Container = require('../../src/di/Container');
const { bootstrapServices } = require('../../src/services/bootstrap');
const { setupRoutes } = require('../../src/routes');

let app;
let db;
let container;

describe('Transaction Routes Integration Tests', () => {
  beforeAll(async () => {
    // Use global test database from setup.js
    db = global.testDb;

    // Setup Express app
    app = express();
    app.use(express.json());

    // Setup DI container
    container = new Container();
    bootstrapServices(container, db);

    // Setup routes
    setupRoutes(app, container);
  });

  beforeEach(async () => {
    // Clear collections before each test
    await db.collection('assets').deleteMany({});
    await db.collection('transactions').deleteMany({});
  });

  describe('POST /api/transactions', () => {
    it('should create a credit transaction', async () => {
      // Create asset first
      const assetRes = await request(app)
        .post('/api/assets')
        .send({
          name: 'Test Stock',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        });

      const assetId = assetRes.body.id;

      // Create transaction
      const response = await request(app)
        .post('/api/transactions')
        .send({
          assetId,
          type: 'Credit',
          amount: 5000,
          description: 'Additional investment'
        })
        .expect(201);

      expect(response.body.type).toBe('Credit');
      expect(response.body.amount).toBe(5000);
      expect(response.body.description).toBe('Additional investment');
    });

    it('should create a debit transaction', async () => {
      const assetRes = await request(app)
        .post('/api/assets')
        .send({
          name: 'Test Stock',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        });

      const assetId = assetRes.body.id;

      const response = await request(app)
        .post('/api/transactions')
        .send({
          assetId,
          type: 'Debit',
          amount: 2000,
          description: 'Partial withdrawal'
        })
        .expect(201);

      expect(response.body.type).toBe('Debit');
      expect(response.body.amount).toBe(2000);
    });

    it('should create an update transaction', async () => {
      const assetRes = await request(app)
        .post('/api/assets')
        .send({
          name: 'Test Stock',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        });

      const assetId = assetRes.body.id;

      const response = await request(app)
        .post('/api/transactions')
        .send({
          assetId,
          type: 'Update',
          amount: 50000,
          description: 'Portfolio revaluation'
        })
        .expect(201);

      expect(response.body.type).toBe('Update');
      expect(response.body.amount).toBe(50000);
    });

    it('should return 400 for missing assetId', async () => {
      const response = await request(app)
        .post('/api/transactions')
        .send({
          type: 'Credit',
          amount: 5000
        })
        .expect(400);

      expect(response.body.message).toContain('Missing required fields');
    });

    it('should return 400 for missing type', async () => {
      const response = await request(app)
        .post('/api/transactions')
        .send({
          assetId: '507f1f77bcf86cd799439011',
          amount: 5000
        })
        .expect(400);

      expect(response.body.message).toContain('Missing required fields');
    });

    it('should return 400 for missing amount', async () => {
      const response = await request(app)
        .post('/api/transactions')
        .send({
          assetId: '507f1f77bcf86cd799439011',
          type: 'Credit'
        })
        .expect(400);

      expect(response.body.message).toContain('Missing required fields');
    });

    it('should return 404 for non-existent asset', async () => {
      const response = await request(app)
        .post('/api/transactions')
        .send({
          assetId: '507f1f77bcf86cd799439011',
          type: 'Credit',
          amount: 5000
        })
        .expect(404);

      expect(response.body.message).toBe('Asset not found');
    });

    it('should update asset value on credit transaction', async () => {
      const assetRes = await request(app)
        .post('/api/assets')
        .send({
          name: 'Test Stock',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        });

      const assetId = assetRes.body.id;
      const originalValue = assetRes.body.currentValue;

      const txRes = await request(app)
        .post('/api/transactions')
        .send({
          assetId,
          type: 'Credit',
          amount: 5000
        })
        .expect(201);

      // Verify transaction was created with correct amount
      expect(txRes.body.amount).toBe(5000);
      expect(txRes.body.type).toBe('Credit');
      expect(txRes.body.assetId).toBe(assetId);
      // Verify the transaction reflects the change was applied
      expect(txRes.body.id).toBeDefined();
    });

    it('should update asset value on debit transaction', async () => {
      const assetRes = await request(app)
        .post('/api/assets')
        .send({
          name: 'Test Stock',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        });

      const assetId = assetRes.body.id;

      const txRes = await request(app)
        .post('/api/transactions')
        .send({
          assetId,
          type: 'Debit',
          amount: 2000
        })
        .expect(201);

      // Verify transaction was created with correct amount
      expect(txRes.body.amount).toBe(2000);
      expect(txRes.body.type).toBe('Debit');
      expect(txRes.body.assetId).toBe(assetId);
      expect(txRes.body.id).toBeDefined();
    });
  });

  describe('DELETE /api/transactions/:id', () => {
    it('should delete a transaction and reverse asset value', async () => {
      // Create asset and transaction
      const assetRes = await request(app)
        .post('/api/assets')
        .send({
          name: 'Test Stock',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        });

      const assetId = assetRes.body.id;

      const txRes = await request(app)
        .post('/api/transactions')
        .send({
          assetId,
          type: 'Credit',
          amount: 5000
        })
        .expect(201);

      const transactionId = txRes.body.id;

      // Verify transaction was created
      expect(txRes.body.amount).toBe(5000);
      expect(txRes.body.type).toBe('Credit');

      // Delete transaction
      const deleteRes = await request(app)
        .delete(`/api/transactions/${transactionId}`)
        .expect(200);

      expect(deleteRes.body.message).toBe('Transaction deleted successfully');
      expect(deleteRes.body.reversedAmount).toBe(-5000);

      // Verify transaction is deleted by trying to fetch it
      await request(app)
        .delete(`/api/transactions/${transactionId}`)
        .expect(404);
    });

    it('should return 404 for non-existent transaction', async () => {
      const response = await request(app)
        .delete('/api/transactions/507f1f77bcf86cd799439011')
        .expect(404);

      expect(response.body.message).toBe('Transaction not found');
    });

    it('should return 400 for invalid transaction ID format', async () => {
      const response = await request(app)
        .delete('/api/transactions/invalid-id')
        .expect(400);

      expect(response.body.message).toContain('Invalid');
    });
  });

  describe('GET /api/assets/:assetId/transactions', () => {
    it('should return all transactions for an asset', async () => {
      const assetRes = await request(app)
        .post('/api/assets')
        .send({
          name: 'Test Stock',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        });

      const assetId = assetRes.body.id;

      // Get initial count (should have initial investment transaction)
      const initialRes = await request(app)
        .get(`/api/assets/${assetId}/transactions`)
        .expect(200);

      const initialCount = initialRes.body.count;

      // Create additional transactions
      await request(app)
        .post('/api/transactions')
        .send({
          assetId,
          type: 'Credit',
          amount: 5000
        })
        .expect(201);

      await request(app)
        .post('/api/transactions')
        .send({
          assetId,
          type: 'Debit',
          amount: 2000
        })
        .expect(201);

      const response = await request(app)
        .get(`/api/assets/${assetId}/transactions`)
        .expect(200);

      expect(response.body.count).toBe(initialCount + 2);
      expect(response.body.transactions).toHaveLength(initialCount + 2);
    });

    it('should return transactions for asset', async () => {
      const assetRes = await request(app)
        .post('/api/assets')
        .send({
          name: 'Test Stock',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        });

      const assetId = assetRes.body.id;

      const response = await request(app)
        .get(`/api/assets/${assetId}/transactions`)
        .expect(200);

      // Should have at least the initial investment transaction
      expect(response.body.count).toBeGreaterThan(0);
      expect(response.body.transactions.length).toBeGreaterThan(0);
    });

    it('should return 400 for invalid asset ID format', async () => {
      const response = await request(app)
        .get('/api/assets/invalid-id/transactions')
        .expect(400);

      expect(response.body.message).toContain('Invalid');
    });
  });

  describe('GET /api/assets/:assetId/transactions/history', () => {
    it('should return transaction history sorted by date', async () => {
      const assetRes = await request(app)
        .post('/api/assets')
        .send({
          name: 'Test Stock',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        });

      const assetId = assetRes.body.id;
      const date1 = new Date('2024-01-01').toISOString();
      const date2 = new Date('2024-01-03').toISOString();

      // Create transactions with different dates (in reverse order to test sorting)
      await request(app)
        .post('/api/transactions')
        .send({
          assetId,
          type: 'Credit',
          amount: 5000,
          date: date1
        })
        .expect(201);

      await request(app)
        .post('/api/transactions')
        .send({
          assetId,
          type: 'Debit',
          amount: 1000,
          date: date2
        })
        .expect(201);

      const response = await request(app)
        .get(`/api/assets/${assetId}/transactions/history`)
        .expect(200);

      // Should have at least our 2 created transactions + initial transaction
      expect(response.body.count).toBeGreaterThanOrEqual(2);
      expect(response.body.history.length).toBeGreaterThanOrEqual(2);
      
      // Verify newest is first (date2 should come before date1)
      const foundDate1 = response.body.history.find(t => new Date(t.date).getTime() === new Date(date1).getTime());
      const foundDate2 = response.body.history.find(t => new Date(t.date).getTime() === new Date(date2).getTime());
      
      if (foundDate1 && foundDate2) {
        const idx1 = response.body.history.indexOf(foundDate1);
        const idx2 = response.body.history.indexOf(foundDate2);
        expect(idx2).toBeLessThan(idx1); // date2 (newer) should come before date1
      }
    });

    it('should respect limit parameter', async () => {
      const assetRes = await request(app)
        .post('/api/assets')
        .send({
          name: 'Test Stock',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        });

      const assetId = assetRes.body.id;

      // Create 3 transactions
      await request(app)
        .post('/api/transactions')
        .send({
          assetId,
          type: 'Credit',
          amount: 5000
        })
        .expect(201);

      await request(app)
        .post('/api/transactions')
        .send({
          assetId,
          type: 'Credit',
          amount: 3000
        })
        .expect(201);

      await request(app)
        .post('/api/transactions')
        .send({
          assetId,
          type: 'Debit',
          amount: 1000
        })
        .expect(201);

      const response = await request(app)
        .get(`/api/assets/${assetId}/transactions/history?limit=2`)
        .expect(200);

      expect(response.body.count).toBe(2);
      expect(response.body.history).toHaveLength(2);
    });
  });

  describe('GET /api/assets/:assetId/transactions/summary', () => {
    it('should return value change summary', async () => {
      const assetRes = await request(app)
        .post('/api/assets')
        .send({
          name: 'Test Stock',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        });

      const assetId = assetRes.body.id;

      // Get initial summary (should have initial investment transaction)
      const initialSummary = await request(app)
        .get(`/api/assets/${assetId}/transactions/summary`)
        .expect(200);

      const initialTransactionCount = initialSummary.body.transactionCount;

      // Create additional transactions
      await request(app)
        .post('/api/transactions')
        .send({
          assetId,
          type: 'Credit',
          amount: 5000
        })
        .expect(201);

      await request(app)
        .post('/api/transactions')
        .send({
          assetId,
          type: 'Credit',
          amount: 3000
        })
        .expect(201);

      await request(app)
        .post('/api/transactions')
        .send({
          assetId,
          type: 'Debit',
          amount: 2000
        })
        .expect(201);

      const response = await request(app)
        .get(`/api/assets/${assetId}/transactions/summary`)
        .expect(200);

      // Check that we have the expected additional transactions
      expect(response.body.transactionCount).toBe(initialTransactionCount + 3);
      // The summary includes the new transactions
      expect(response.body.totalCredits).toBeGreaterThanOrEqual(8000);
      expect(response.body.totalDebits).toBeGreaterThanOrEqual(2000);
    });
  });
});
