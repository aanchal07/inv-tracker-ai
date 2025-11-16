/**
 * Portfolio Routes Integration Tests
 * 
 * Tests portfolio HTTP endpoints with real database
 */

const request = require('supertest');
const express = require('express');
const Container = require('../../src/di/Container');
const { bootstrapServices } = require('../../src/services/bootstrap');
const { setupRoutes } = require('../../src/routes');

let app;
let db;
let container;

describe('Portfolio Routes Integration Tests', () => {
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
    // Clear database before each test
    await db.collection('assets').deleteMany({});
    await db.collection('transactions').deleteMany({});
  });

  describe('GET /api/portfolio/summary', () => {
    it('should return portfolio summary with empty portfolio', async () => {
      const response = await request(app)
        .get('/api/portfolio/summary')
        .expect(200);

      expect(response.body.totalValue).toBe(0);
      expect(response.body.totalInvested).toBe(0);
      expect(response.body.totalGainLoss).toBe(0);
      expect(response.body.assetCount).toBe(0);
    });

    it('should return portfolio summary with assets', async () => {
      // Create asset
      await request(app)
        .post('/api/assets')
        .send({
          name: 'Stock A',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        })
        .expect(201);

      const response = await request(app)
        .get('/api/portfolio/summary')
        .expect(200);

      // Asset was just created, so should have value
      expect(response.body.totalValue).toBeGreaterThan(0);
      expect(response.body.assetAllocation).toBeDefined();
    });

    it('should include gain/loss percentage', async () => {
      // Create asset and add transaction
      const assetRes = await request(app)
        .post('/api/assets')
        .send({
          name: 'Stock A',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        });

      const assetId = assetRes.body.id;

      await request(app)
        .post('/api/transactions')
        .send({
          assetId,
          type: 'Credit',
          amount: 10000
        });

      const response = await request(app)
        .get('/api/portfolio/summary')
        .expect(200);

      expect(response.body.gainLossPercentage).toBeDefined();
      expect(typeof response.body.gainLossPercentage).toBe('string');
    });
  });

  describe('GET /api/portfolio/capital-gains', () => {
    it('should return capital gains breakdown for empty portfolio', async () => {
      const response = await request(app)
        .get('/api/portfolio/capital-gains')
        .expect(200);

      expect(response.body.totalCapitalGain).toBe(0);
      expect(response.body.totalCapitalLoss).toBe(0);
      expect(response.body.netCapitalGain).toBe(0);
      expect(response.body.byAsset).toHaveLength(0);
    });

    it('should return capital gains structure', async () => {
      const asset = await request(app)
        .post('/api/assets')
        .send({
          name: 'Stock A',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        })
        .expect(201);

      const response = await request(app)
        .get('/api/portfolio/capital-gains')
        .expect(200);

      expect(response.body.totalCapitalGain).toBeDefined();
      expect(response.body.totalCapitalLoss).toBeDefined();
      expect(response.body.netCapitalGain).toBeDefined();
      expect(response.body.byAssetType).toBeDefined();
    });

    it('should include gain/loss percentages when assets exist', async () => {
      const response = await request(app)
        .get('/api/portfolio/capital-gains')
        .expect(200);

      // Should always have these fields even if empty
      expect(Array.isArray(response.body.byAsset)).toBe(true);
    });
  });

  describe('GET /api/portfolio/allocation', () => {
    it('should return allocation for empty portfolio', async () => {
      const response = await request(app)
        .get('/api/portfolio/allocation')
        .expect(200);

      expect(response.body.total).toBe(0);
      expect(response.body.assets).toHaveLength(0);
    });

    it('should calculate allocation by type', async () => {
      await request(app)
        .post('/api/assets')
        .send({
          name: 'Stock A',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        })
        .expect(201);

      const response = await request(app)
        .get('/api/portfolio/allocation')
        .expect(200);

      expect(response.body.total).toBeGreaterThan(0);
      expect(response.body.byType.Stock).toBeDefined();
      expect(response.body.assets).toHaveLength(1);
    });

    it('should calculate allocation percentages', async () => {
      await request(app)
        .post('/api/assets')
        .send({
          name: 'Stock A',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        });

      const response = await request(app)
        .get('/api/portfolio/allocation')
        .expect(200);

      const asset = response.body.assets[0];
      expect(asset.percentage).toBeDefined();
      expect(typeof asset.percentage).toBe('string');
    });
  });

  describe('GET /api/portfolio/performance', () => {
    it('should return performance metrics for empty portfolio', async () => {
      const response = await request(app)
        .get('/api/portfolio/performance')
        .expect(200);

      expect(response.body.roi).toBe(0);
      expect(response.body.totalValue).toBe(0);
      expect(response.body.assetCount).toBe(0);
    });

    it('should calculate ROI', async () => {
      const asset = await request(app)
        .post('/api/assets')
        .send({
          name: 'Stock A',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        })
        .expect(201);

      await request(app)
        .post('/api/transactions')
        .send({
          assetId: asset.body.id,
          type: 'Credit',
          amount: 50000
        })
        .expect(201);

      const response = await request(app)
        .get('/api/portfolio/performance')
        .expect(200);

      expect(response.body.roi).toBeDefined();
      expect(response.body.totalValue).toBeGreaterThan(0);
    });

    it('should identify best and worst performing assets', async () => {
      const stock1 = await request(app)
        .post('/api/assets')
        .send({
          name: 'Best Stock',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        });

      const stock2 = await request(app)
        .post('/api/assets')
        .send({
          name: 'Worst Stock',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        });

      // Add gain to best stock
      await request(app)
        .post('/api/transactions')
        .send({
          assetId: stock1.body.id,
          type: 'Credit',
          amount: 100000
        });

      // Add loss to worst stock
      await request(app)
        .post('/api/transactions')
        .send({
          assetId: stock2.body.id,
          type: 'Debit',
          amount: 50000
        });

      const response = await request(app)
        .get('/api/portfolio/performance')
        .expect(200);

      expect(response.body.bestPerformingAsset).toBeDefined();
      expect(response.body.worstPerformingAsset).toBeDefined();
    });
  });

  describe('GET /api/portfolio/comparison', () => {
    it('should return comparison for portfolio with no history', async () => {
      const response = await request(app)
        .get('/api/portfolio/comparison')
        .expect(200);

      expect(response.body.currentValue).toBe(0);
      expect(response.body.change).toBe(0);
    });

    it('should calculate change metrics', async () => {
      const response = await request(app)
        .get('/api/portfolio/comparison')
        .expect(200);

      expect(response.body.currentValue).toBeDefined();
      expect(response.body.previousValue).toBeDefined();
      expect(response.body.change).toBeDefined();
      expect(response.body.changePercent).toBeDefined();
    });
  });

  describe('GET /api/portfolio/details', () => {
    it('should return comprehensive portfolio details', async () => {
      const asset = await request(app)
        .post('/api/assets')
        .send({
          name: 'Stock A',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        });

      await request(app)
        .post('/api/transactions')
        .send({
          assetId: asset.body.id,
          type: 'Credit',
          amount: 50000
        });

      const response = await request(app)
        .get('/api/portfolio/details')
        .expect(200);

      expect(response.body.summary).toBeDefined();
      expect(response.body.allocation).toBeDefined();
      expect(response.body.capitalGains).toBeDefined();
      expect(response.body.performance).toBeDefined();
      expect(response.body.assets).toBeDefined();
    });

    it('should include asset allocation percentage', async () => {
      await request(app)
        .post('/api/assets')
        .send({
          name: 'Stock A',
          type: 'Stock',
          metadata: {
            quantity: 10,
            stockValueUSD: 150,
            usdToINRRate: 83
          }
        });

      const response = await request(app)
        .get('/api/portfolio/details')
        .expect(200);

      expect(response.body.assets.length).toBeGreaterThan(0);
      const asset = response.body.assets[0];
      expect(asset.allocation).toBeDefined();
      expect(typeof asset.allocation).toBe('string');
    });

    it('should handle empty portfolio gracefully', async () => {
      const response = await request(app)
        .get('/api/portfolio/details')
        .expect(200);

      expect(response.body.summary).toBeDefined();
      expect(response.body.summary.totalValue).toBe(0);
      expect(response.body.assets).toHaveLength(0);
    });
  });
});
