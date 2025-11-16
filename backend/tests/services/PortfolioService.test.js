/**
 * PortfolioService Unit Tests
 */

const PortfolioService = require('../../src/services/PortfolioService');

describe('PortfolioService', () => {
  let portfolioService;
  let mockAssetService;
  let mockTransactionService;

  beforeEach(() => {
    mockAssetService = {
      getAllAssets: jest.fn(),
      getPortfolioSummary: jest.fn(),
      getChartData: jest.fn()
    };

    mockTransactionService = {};

    portfolioService = new PortfolioService(mockAssetService, mockTransactionService);
  });

  describe('getPortfolioSummary()', () => {
    it('should return portfolio summary with enhancement metrics', async () => {
      mockAssetService.getAllAssets.mockResolvedValue([
        { id: '1', name: 'Stock A', isDeleted: false },
        { id: '2', name: 'Stock B', isDeleted: false }
      ]);

      mockAssetService.getPortfolioSummary.mockResolvedValue({
        totalValue: 150000,
        totalInvested: 100000,
        totalGainLoss: 50000,
        assets: [
          { id: '1', name: 'Stock A', type: 'Stock', currentValue: 75000, totalInvested: 50000 },
          { id: '2', name: 'Stock B', type: 'Stock', currentValue: 75000, totalInvested: 50000 }
        ]
      });

      const result = await portfolioService.getPortfolioSummary();

      expect(result.totalValue).toBe(150000);
      expect(result.totalInvested).toBe(100000);
      expect(result.totalGainLoss).toBe(50000);
      expect(result.gainLossPercentage).toBe('50.00');
      expect(result.assetCount).toBe(2);
      expect(result.assets).toHaveLength(2);
      expect(result.assetAllocation).toBeDefined();
    });

    it('should handle zero invested amount', async () => {
      mockAssetService.getAllAssets.mockResolvedValue([]);
      mockAssetService.getPortfolioSummary.mockResolvedValue({
        totalValue: 0,
        totalInvested: 0,
        totalGainLoss: 0,
        assets: []
      });

      const result = await portfolioService.getPortfolioSummary();

      expect(result.gainLossPercentage).toBe('0.00');
    });

    it('should filter deleted assets from count', async () => {
      mockAssetService.getAllAssets.mockResolvedValue([
        { id: '1', name: 'Stock A', isDeleted: false }
      ]);

      mockAssetService.getPortfolioSummary.mockResolvedValue({
        totalValue: 75000,
        totalInvested: 50000,
        totalGainLoss: 25000,
        assets: [
          { id: '1', name: 'Stock A', type: 'Stock', currentValue: 75000, totalInvested: 50000 }
        ]
      });

      const result = await portfolioService.getPortfolioSummary();

      expect(result.assetCount).toBe(1);
    });
  });

  describe('getCapitalGains()', () => {
    it('should calculate capital gains by asset type', async () => {
      mockAssetService.getAllAssets.mockResolvedValue([
        {
          id: '1',
          name: 'Stock A',
          type: 'Stock',
          isDeleted: false,
          currentValue: 75000,
          totalInvested: 50000
        },
        {
          id: '2',
          name: 'Mutual Fund A',
          type: 'MutualFund',
          isDeleted: false,
          currentValue: 30000,
          totalInvested: 40000
        }
      ]);

      const result = await portfolioService.getCapitalGains();

      expect(result.totalCapitalGain).toBe(25000); // Stock gain
      expect(result.totalCapitalLoss).toBe(10000); // MF loss
      expect(result.netCapitalGain).toBe(15000);
      expect(result.byAssetType.Stock).toBeDefined();
      expect(result.byAssetType.Stock.netGain).toBe(25000);
      expect(result.byAssetType.MutualFund).toBeDefined();
      expect(result.byAssetType.MutualFund.netGain).toBe(-10000);
      expect(result.byAsset).toHaveLength(2);
    });

    it('should calculate gain/loss percentages', async () => {
      mockAssetService.getAllAssets.mockResolvedValue([
        {
          id: '1',
          name: 'Stock A',
          type: 'Stock',
          isDeleted: false,
          currentValue: 100000,
          totalInvested: 50000
        }
      ]);

      const result = await portfolioService.getCapitalGains();

      expect(result.byAsset[0].gainLoss).toBe(50000);
      expect(result.byAsset[0].gainLossPercent).toBe('100.00');
    });

    it('should handle zero invested assets', async () => {
      mockAssetService.getAllAssets.mockResolvedValue([
        {
          id: '1',
          name: 'Stock A',
          type: 'Stock',
          isDeleted: false,
          currentValue: 50000,
          totalInvested: 0
        }
      ]);

      const result = await portfolioService.getCapitalGains();

      expect(result.byAsset[0].gainLossPercent).toBe(0);
    });

    it('should filter deleted assets', async () => {
      mockAssetService.getAllAssets.mockResolvedValue([
        {
          id: '1',
          name: 'Stock A',
          type: 'Stock',
          isDeleted: false,
          currentValue: 75000,
          totalInvested: 50000
        },
        {
          id: '2',
          name: 'Deleted Asset',
          type: 'Stock',
          isDeleted: true,
          currentValue: 100000,
          totalInvested: 100000
        }
      ]);

      const result = await portfolioService.getCapitalGains();

      expect(result.byAsset).toHaveLength(1);
      expect(result.byAsset[0].id).toBe('1');
    });
  });

  describe('getAssetAllocation()', () => {
    it('should calculate allocation by type and asset', async () => {
      mockAssetService.getPortfolioSummary.mockResolvedValue({
        totalValue: 100000,
        totalInvested: 80000,
        totalGainLoss: 20000,
        assets: [
          { id: '1', name: 'Stock A', type: 'Stock', currentValue: 60000, totalInvested: 50000 },
          { id: '2', name: 'MF A', type: 'MutualFund', currentValue: 40000, totalInvested: 30000 }
        ]
      });

      const result = await portfolioService.getAssetAllocation();

      expect(result.total).toBe(100000);
      expect(result.byType.Stock.value).toBe(60000);
      expect(result.byType.Stock.percentage).toBe('60.00');
      expect(result.byType.MutualFund.percentage).toBe('40.00');
      expect(result.assets).toHaveLength(2);
      expect(result.assets[0].percentage).toBe('60.00');
    });

    it('should handle zero portfolio value', async () => {
      mockAssetService.getPortfolioSummary.mockResolvedValue({
        totalValue: 0,
        totalInvested: 0,
        totalGainLoss: 0,
        assets: []
      });

      const result = await portfolioService.getAssetAllocation();

      expect(result.total).toBe(0);
      expect(result.byType).toEqual({});
    });
  });

  describe('getPerformanceMetrics()', () => {
    it('should calculate ROI and performance metrics', async () => {
      mockAssetService.getPortfolioSummary.mockResolvedValue({
        totalValue: 150000,
        totalInvested: 100000,
        totalGainLoss: 50000,
        assets: [
          { id: '1', name: 'Stock A', type: 'Stock', currentValue: 75000, totalInvested: 50000 },
          { id: '2', name: 'Stock B', type: 'Stock', currentValue: 75000, totalInvested: 50000 }
        ]
      });

      mockAssetService.getAllAssets.mockResolvedValue([
        {
          id: '1',
          name: 'Stock A',
          type: 'Stock',
          isDeleted: false,
          currentValue: 75000,
          totalInvested: 50000
        },
        {
          id: '2',
          name: 'Stock B',
          type: 'Stock',
          isDeleted: false,
          currentValue: 75000,
          totalInvested: 50000
        }
      ]);

      const result = await portfolioService.getPerformanceMetrics();

      expect(result.roi).toBe('50.00');
      expect(result.totalValue).toBe(150000);
      expect(result.totalInvested).toBe(100000);
      expect(result.totalGainLoss).toBe(50000);
      expect(result.assetCount).toBe(2);
      expect(result.assetTypeCount).toBe(1);
      expect(result.bestPerformingAsset).toBeDefined();
      expect(result.worstPerformingAsset).toBeDefined();
    });

    it('should identify best and worst performing assets', async () => {
      mockAssetService.getPortfolioSummary.mockResolvedValue({
        totalValue: 120000,
        totalInvested: 100000,
        totalGainLoss: 20000,
        assets: []
      });

      mockAssetService.getAllAssets.mockResolvedValue([
        {
          id: '1',
          name: 'Best Asset',
          type: 'Stock',
          isDeleted: false,
          currentValue: 100000,
          totalInvested: 50000
        },
        {
          id: '2',
          name: 'Worst Asset',
          type: 'Stock',
          isDeleted: false,
          currentValue: 20000,
          totalInvested: 50000
        }
      ]);

      const result = await portfolioService.getPerformanceMetrics();

      expect(result.bestPerformingAsset.gainLoss).toBe(50000);
      expect(result.bestPerformingAsset.gainPercent).toBe('100.00');
      expect(result.worstPerformingAsset.gainLoss).toBe(-30000);
      expect(result.worstPerformingAsset.gainPercent).toBe('-60.00');
    });

    it('should handle zero invested portfolio', async () => {
      mockAssetService.getPortfolioSummary.mockResolvedValue({
        totalValue: 0,
        totalInvested: 0,
        totalGainLoss: 0,
        assets: []
      });

      mockAssetService.getAllAssets.mockResolvedValue([]);

      const result = await portfolioService.getPerformanceMetrics();

      expect(result.roi).toBe(0);
      expect(result.assetCount).toBe(0);
    });
  });

  describe('getPortfolioComparison()', () => {
    it('should calculate portfolio change metrics', async () => {
      mockAssetService.getPortfolioSummary.mockResolvedValue({
        totalValue: 150000,
        totalInvested: 100000,
        totalGainLoss: 50000,
        assets: []
      });

      mockAssetService.getChartData.mockResolvedValue({
        data: {
          '2024-01-01': 100000,
          '2024-01-02': 150000
        }
      });

      const result = await portfolioService.getPortfolioComparison();

      expect(result.currentValue).toBe(150000);
      expect(result.previousValue).toBe(100000);
      expect(result.change).toBe(50000);
      expect(result.changePercent).toBe('50.00');
    });

    it('should handle insufficient historical data', async () => {
      mockAssetService.getPortfolioSummary.mockResolvedValue({
        totalValue: 100000,
        totalInvested: 100000,
        totalGainLoss: 0,
        assets: []
      });

      mockAssetService.getChartData.mockResolvedValue({
        data: {
          '2024-01-01': 100000
        }
      });

      const result = await portfolioService.getPortfolioComparison();

      expect(result.currentValue).toBe(100000);
      expect(result.change).toBe(0);
      expect(result.changePercent).toBe(0);
    });

    it('should handle empty chart data', async () => {
      mockAssetService.getPortfolioSummary.mockResolvedValue({
        totalValue: 100000,
        totalInvested: 100000,
        totalGainLoss: 0,
        assets: []
      });

      mockAssetService.getChartData.mockResolvedValue({
        data: {}
      });

      const result = await portfolioService.getPortfolioComparison();

      expect(result.change).toBe(0);
    });
  });

  describe('getPortfolioDetails()', () => {
    it('should return comprehensive portfolio breakdown', async () => {
      mockAssetService.getPortfolioSummary.mockResolvedValue({
        totalValue: 100000,
        totalInvested: 80000,
        totalGainLoss: 20000,
        assets: [
          { id: '1', name: 'Stock A', type: 'Stock', currentValue: 60000, totalInvested: 50000 },
          { id: '2', name: 'MF A', type: 'MutualFund', currentValue: 40000, totalInvested: 30000 }
        ]
      });

      mockAssetService.getAllAssets.mockResolvedValue([
        { id: '1', name: 'Stock A', type: 'Stock', isDeleted: false, currentValue: 60000, totalInvested: 50000 },
        { id: '2', name: 'MF A', type: 'MutualFund', isDeleted: false, currentValue: 40000, totalInvested: 30000 }
      ]);

      mockAssetService.getChartData.mockResolvedValue({
        data: { '2024-01-01': 80000, '2024-01-02': 100000 }
      });

      const result = await portfolioService.getPortfolioDetails();

      expect(result.summary).toBeDefined();
      expect(result.allocation).toBeDefined();
      expect(result.capitalGains).toBeDefined();
      expect(result.performance).toBeDefined();
      expect(result.assets).toHaveLength(2);
      expect(result.assets[0].allocation).toBe('60.00');
    });

    it('should calculate allocation percentage for each asset', async () => {
      mockAssetService.getPortfolioSummary.mockResolvedValue({
        totalValue: 100000,
        totalInvested: 100000,
        totalGainLoss: 0,
        assets: [
          { id: '1', name: 'Asset A', type: 'Stock', currentValue: 50000, totalInvested: 50000 },
          { id: '2', name: 'Asset B', type: 'Stock', currentValue: 50000, totalInvested: 50000 }
        ]
      });

      mockAssetService.getAllAssets.mockResolvedValue([
        { id: '1', name: 'Asset A', type: 'Stock', isDeleted: false, currentValue: 50000, totalInvested: 50000 },
        { id: '2', name: 'Asset B', type: 'Stock', isDeleted: false, currentValue: 50000, totalInvested: 50000 }
      ]);

      mockAssetService.getChartData.mockResolvedValue({ data: {} });

      const result = await portfolioService.getPortfolioDetails();

      expect(result.assets[0].allocation).toBe('50.00');
      expect(result.assets[1].allocation).toBe('50.00');
    });
  });

  describe('_calculateAssetAllocation()', () => {
    it('should calculate allocation percentages by type', () => {
      const portfolio = {
        totalValue: 100000,
        assets: [
          { id: '1', name: 'Stock A', type: 'Stock', currentValue: 60000, totalInvested: 50000 },
          { id: '2', name: 'Stock B', type: 'Stock', currentValue: 20000, totalInvested: 15000 },
          { id: '3', name: 'MF A', type: 'MutualFund', currentValue: 20000, totalInvested: 15000 }
        ]
      };

      const result = portfolioService._calculateAssetAllocation(portfolio);

      expect(result.Stock.value).toBe(80000);
      expect(result.Stock.percentage).toBe('80.00');
      expect(result.Stock.assetCount).toBe(2);
      expect(result.MutualFund.value).toBe(20000);
      expect(result.MutualFund.percentage).toBe('20.00');
      expect(result.MutualFund.assetCount).toBe(1);
    });

    it('should handle zero total value', () => {
      const portfolio = {
        totalValue: 0,
        assets: []
      };

      const result = portfolioService._calculateAssetAllocation(portfolio);

      expect(result).toEqual({});
    });
  });
});
