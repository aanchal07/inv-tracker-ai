/**
 * Asset Controller Integration Tests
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

describe('Asset Routes Integration Tests', () => {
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

  describe('POST /api/assets', () => {
    it('should create a stock asset', async () => {
      const response = await request(app)
        .post('/api/assets')
        .send({
          name: 'Apple Stock',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        });

      expect(response.status).toBe(201);
      expect(response.body.name).toBe('Apple Stock');
      expect(response.body.type).toBe('Stock');
      expect(response.body.currentValue).toBe(10 * 150 * 83); // 124500
      expect(response.body.id).toBeDefined();
    });

    it('should create a mutual fund asset', async () => {
      const response = await request(app)
        .post('/api/assets')
        .send({
          name: 'HDFC Growth',
          type: 'Mutual Fund',
          metadata: { units: 100, nav: 250 }
        });

      expect(response.status).toBe(201);
      expect(response.body.name).toBe('HDFC Growth');
      expect(response.body.currentValue).toBe(100 * 250); // 25000
    });

    it('should return 400 if required fields missing', async () => {
      const response = await request(app)
        .post('/api/assets')
        .send({
          name: 'Test Asset'
          // missing type and metadata
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('Missing required fields');
    });

    it('should return 400 if stock metadata incomplete', async () => {
      const response = await request(app)
        .post('/api/assets')
        .send({
          name: 'Apple Stock',
          type: 'Stock',
          metadata: { quantity: 10 } // missing stockValueUSD and usdToINRRate
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('quantity, stockValueUSD, and usdToINRRate');
    });
  });

  describe('PUT /api/assets/:id', () => {
    it('should update asset name', async () => {
      // Create asset first
      const createRes = await request(app)
        .post('/api/assets')
        .send({
          name: 'Old Name',
          type: 'Mutual Fund',
          metadata: { units: 50, nav: 100 }
        });

      const assetId = createRes.body.id;

      // Update it
      const updateRes = await request(app)
        .put(`/api/assets/${assetId}`)
        .send({
          name: 'New Name',
          type: 'Mutual Fund',
          metadata: { units: 50, nav: 100 }
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.name).toBe('New Name');
    });

    it('should return 404 for non-existent asset', async () => {
      const response = await request(app)
        .put('/api/assets/000000000000000000000000')
        .send({
          name: 'New Name',
          type: 'Mutual Fund',
          metadata: { units: 50, nav: 100 }
        });

      expect(response.status).toBe(404);
      expect(response.body.message).toBe('Asset not found');
    });
  });

  describe('DELETE /api/assets/:id', () => {
    it('should soft delete asset', async () => {
      // Create asset first
      const createRes = await request(app)
        .post('/api/assets')
        .send({
          name: 'Test Asset',
          type: 'Mutual Fund',
          metadata: { units: 50, nav: 100 }
        });

      const assetId = createRes.body.id;

      // Delete it
      const deleteRes = await request(app)
        .delete(`/api/assets/${assetId}`);

      expect(deleteRes.status).toBe(204);
    });

    it('should return 404 for non-existent asset', async () => {
      const response = await request(app)
        .delete('/api/assets/000000000000000000000000');

      expect(response.status).toBe(404);
    });
  });

  describe('DELETE /api/assets/:id/permanent', () => {
    it('should permanently delete asset and transactions', async () => {
      // Create asset
      const createRes = await request(app)
        .post('/api/assets')
        .send({
          name: 'Test Asset',
          type: 'Mutual Fund',
          metadata: { units: 50, nav: 100 }
        });

      const assetId = createRes.body.id;

      // Permanently delete it
      const deleteRes = await request(app)
        .delete(`/api/assets/${assetId}/permanent`);

      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.message).toBe('Asset permanently deleted');
      expect(deleteRes.body.deletedTransactions).toBeGreaterThan(0);
    });

    it('should return 404 for non-existent asset', async () => {
      const response = await request(app)
        .delete('/api/assets/000000000000000000000000/permanent');

      expect(response.status).toBe(404);
    });
  });

  describe('GET /api/summary', () => {
    it('should return portfolio summary', async () => {
      // Create some assets
      await request(app)
        .post('/api/assets')
        .send({
          name: 'Asset 1',
          type: 'Mutual Fund',
          metadata: { units: 50, nav: 100 } // 5000
        });

      await request(app)
        .post('/api/assets')
        .send({
          name: 'Asset 2',
          type: 'Mutual Fund',
          metadata: { units: 100, nav: 100 } // 10000
        });

      const response = await request(app).get('/api/summary');

      expect(response.status).toBe(200);
      expect(response.body.totalValue).toBe(15000);
      expect(response.body.totalAssets).toBe(2);
      expect(response.body.assets).toHaveLength(2);
      expect(response.body.transactions).toBeDefined();
      expect(response.body.distribution).toBeDefined();
    });

    it('should return empty summary when no assets', async () => {
      const response = await request(app).get('/api/summary');

      expect(response.status).toBe(200);
      expect(response.body.totalValue).toBe(0);
      expect(response.body.totalAssets).toBe(0);
      expect(response.body.assets).toHaveLength(0);
    });
  });

  describe('GET /api/chart-data', () => {
    it('should return portfolio chart data', async () => {
      // Create assets
      await request(app)
        .post('/api/assets')
        .send({
          name: 'Asset 1',
          type: 'Mutual Fund',
          metadata: { units: 50, nav: 100 }
        });

      const response = await request(app).get('/api/chart-data');

      expect(response.status).toBe(200);
      expect(typeof response.body).toBe('object');
    });

    it('should return asset-specific chart data', async () => {
      // Create asset
      const createRes = await request(app)
        .post('/api/assets')
        .send({
          name: 'Test Asset',
          type: 'Mutual Fund',
          metadata: { units: 50, nav: 100 }
        });

      const assetId = createRes.body.id;

      const response = await request(app)
        .get('/api/chart-data')
        .query({ assetId });

      expect(response.status).toBe(200);
      expect(typeof response.body).toBe('object');
    });
  });
});
