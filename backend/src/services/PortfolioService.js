/**
 * PortfolioService - Portfolio-level aggregation and analytics
 * 
 * Calculates portfolio summary, capital gains, asset allocation, and performance metrics.
 * Depends on AssetService and TransactionService.
 */

class PortfolioService {
  constructor(assetService, transactionService) {
    this.assetService = assetService;
    this.transactionService = transactionService;
  }

  /**
   * Get complete portfolio summary with totals, allocation, and performance
   * @returns {Promise<Object>} Complete portfolio summary
   */
  async getPortfolioSummary() {
    const assets = await this.assetService.getAllAssets();
    const assetPortfolio = await this.assetService.getPortfolioSummary();

    // Calculate totalInvested and totalGainLoss from assets
    let totalInvested = 0;
    let totalGainLoss = 0;

    for (const asset of assetPortfolio.assets) {
      // Assuming each asset has totalInvested property from repository
      const assetTotalInvested = asset.totalInvested || 0;
      totalInvested += assetTotalInvested;
      totalGainLoss += (asset.currentValue - assetTotalInvested);
    }

    // Enhance portfolio with additional metrics
    const summary = {
      totalValue: assetPortfolio.totalValue || 0,
      totalInvested: totalInvested,
      totalGainLoss: totalGainLoss,
      gainLossPercentage: totalInvested > 0 
        ? ((totalGainLoss / totalInvested) * 100).toFixed(2)
        : '0.00',
      assetCount: assets.length,
      assets: assetPortfolio.assets,
      assetAllocation: this._calculateAssetAllocation(assetPortfolio)
    };

    return summary;
  }

  /**
   * Calculate capital gains/losses for portfolio
   * @returns {Promise<Object>} Capital gains breakdown by asset type
   */
  async getCapitalGains() {
    const assets = await this.assetService.getAllAssets();
    const activeAssets = assets.filter(a => !a.isDeleted);

    const gains = {
      totalCapitalGain: 0,
      totalCapitalLoss: 0,
      netCapitalGain: 0,
      byAssetType: {},
      byAsset: []
    };

    // Group by asset type
    const assetTypeMap = {};
    
    for (const asset of activeAssets) {
      const gainLoss = asset.currentValue - asset.totalInvested;
      const gainLossPercent = asset.totalInvested > 0 
        ? ((gainLoss / asset.totalInvested) * 100).toFixed(2)
        : 0;

      // Track overall gains/losses
      if (gainLoss > 0) {
        gains.totalCapitalGain += gainLoss;
      } else if (gainLoss < 0) {
        gains.totalCapitalLoss += Math.abs(gainLoss);
      }

      // Track by asset type
      if (!assetTypeMap[asset.type]) {
        assetTypeMap[asset.type] = {
          gain: 0,
          loss: 0,
          count: 0,
          assets: []
        };
      }

      if (gainLoss > 0) {
        assetTypeMap[asset.type].gain += gainLoss;
      } else if (gainLoss < 0) {
        assetTypeMap[asset.type].loss += Math.abs(gainLoss);
      }
      assetTypeMap[asset.type].count++;
      assetTypeMap[asset.type].assets.push({
        id: asset.id,
        name: asset.name,
        gainLoss,
        gainLossPercent,
        currentValue: asset.currentValue,
        totalInvested: asset.totalInvested
      });

      // Track by individual asset
      gains.byAsset.push({
        id: asset.id,
        name: asset.name,
        type: asset.type,
        gainLoss,
        gainLossPercent,
        currentValue: asset.currentValue,
        totalInvested: asset.totalInvested
      });
    }

    // Build byAssetType summary
    for (const [type, data] of Object.entries(assetTypeMap)) {
      gains.byAssetType[type] = {
        totalGain: data.gain,
        totalLoss: data.loss,
        netGain: data.gain - data.loss,
        count: data.count,
        assets: data.assets
      };
    }

    gains.netCapitalGain = gains.totalCapitalGain - gains.totalCapitalLoss;

    return gains;
  }

  /**
   * Get asset allocation breakdown
   * @returns {Promise<Object>} Asset allocation by type and individual
   */
  async getAssetAllocation() {
    const portfolio = await this.assetService.getPortfolioSummary();
    return {
      total: portfolio.totalValue,
      byType: this._calculateAssetAllocation(portfolio),
      assets: portfolio.assets.map(asset => ({
        id: asset.id,
        name: asset.name,
        type: asset.type,
        value: asset.currentValue,
        percentage: portfolio.totalValue > 0 
          ? ((asset.currentValue / portfolio.totalValue) * 100).toFixed(2)
          : 0
      }))
    };
  }

  /**
   * Get portfolio performance metrics
   * @returns {Promise<Object>} Performance data including ROI, volatility indicators
   */
  async getPerformanceMetrics() {
    const portfolio = await this.assetService.getPortfolioSummary();
    const assets = await this.assetService.getAllAssets();
    const activeAssets = assets.filter(a => !a.isDeleted);

    // Calculate ROI
    const roi = portfolio.totalInvested > 0 
      ? ((portfolio.totalGainLoss / portfolio.totalInvested) * 100).toFixed(2)
      : 0;

    // Calculate asset diversity
    const assetTypes = new Set(activeAssets.map(a => a.type)).size;

    // Find best and worst performing assets
    let bestAsset = null;
    let worstAsset = null;
    let maxGain = -Infinity;
    let maxLoss = Infinity;

    for (const asset of activeAssets) {
      const gainLoss = asset.currentValue - asset.totalInvested;
      if (gainLoss > maxGain) {
        maxGain = gainLoss;
        bestAsset = {
          id: asset.id,
          name: asset.name,
          gainLoss,
          gainPercent: asset.totalInvested > 0 
            ? ((gainLoss / asset.totalInvested) * 100).toFixed(2)
            : 0
        };
      }
      if (gainLoss < maxLoss) {
        maxLoss = gainLoss;
        worstAsset = {
          id: asset.id,
          name: asset.name,
          gainLoss,
          gainPercent: asset.totalInvested > 0 
            ? ((gainLoss / asset.totalInvested) * 100).toFixed(2)
            : 0
        };
      }
    }

    return {
      roi,
      totalValue: portfolio.totalValue,
      totalInvested: portfolio.totalInvested,
      totalGainLoss: portfolio.totalGainLoss,
      assetCount: activeAssets.length,
      assetTypeCount: assetTypes,
      bestPerformingAsset: bestAsset,
      worstPerformingAsset: worstAsset
    };
  }

  /**
   * Get portfolio comparison data (current vs previous snapshots)
   * @returns {Promise<Object>} Portfolio comparison metrics
   */
  async getPortfolioComparison() {
    const portfolio = await this.assetService.getPortfolioSummary();
    const chartData = await this.assetService.getChartData(null);

    // Calculate change metrics if we have historical data
    const dataPoints = Object.entries(chartData.data || {});
    if (dataPoints.length < 2) {
      return {
        currentValue: portfolio.totalValue,
        previousValue: portfolio.totalValue,
        change: 0,
        changePercent: 0,
        dataPoints: chartData.data
      };
    }

    const sortedDates = dataPoints.sort((a, b) => 
      new Date(a[0]) - new Date(b[0])
    );

    const previousValue = sortedDates[sortedDates.length - 2][1];
    const currentValue = sortedDates[sortedDates.length - 1][1];
    const change = currentValue - previousValue;
    const changePercent = previousValue > 0 
      ? ((change / previousValue) * 100).toFixed(2)
      : 0;

    return {
      currentValue,
      previousValue,
      change,
      changePercent,
      dataPoints: chartData.data
    };
  }

  /**
   * Get detailed portfolio breakdown
   * @returns {Promise<Object>} Detailed portfolio information
   */
  async getPortfolioDetails() {
    const [portfolio, allocation, capitalGains, performance] = await Promise.all([
      this.assetService.getPortfolioSummary(),
      this.getAssetAllocation(),
      this.getCapitalGains(),
      this.getPerformanceMetrics()
    ]);

    return {
      summary: {
        totalValue: portfolio.totalValue,
        totalInvested: portfolio.totalInvested,
        totalGainLoss: portfolio.totalGainLoss,
        gainLossPercent: portfolio.totalInvested > 0 
          ? ((portfolio.totalGainLoss / portfolio.totalInvested) * 100).toFixed(2)
          : 0
      },
      allocation: allocation.byType,
      capitalGains: {
        totalGain: capitalGains.totalCapitalGain,
        totalLoss: capitalGains.totalCapitalLoss,
        netGain: capitalGains.netCapitalGain,
        byType: capitalGains.byAssetType
      },
      performance,
      assets: portfolio.assets.map(asset => ({
        id: asset.id,
        name: asset.name,
        type: asset.type,
        currentValue: asset.currentValue,
        totalInvested: asset.totalInvested,
        gainLoss: asset.gainLoss,
        allocation: (asset.currentValue / portfolio.totalValue * 100).toFixed(2)
      }))
    };
  }

  /**
   * Calculate asset allocation percentages by type
   * @private
   * @param {Object} portfolio - Portfolio data from AssetService
   * @returns {Object} Allocation breakdown by asset type
   */
  _calculateAssetAllocation(portfolio) {
    const allocation = {};
    const total = portfolio.totalValue || 0;

    if (total === 0) return allocation;

    // Group assets by type
    const typeMap = {};
    for (const asset of portfolio.assets) {
      if (!typeMap[asset.type]) {
        typeMap[asset.type] = 0;
      }
      typeMap[asset.type] += asset.currentValue;
    }

    // Calculate percentages
    for (const [type, value] of Object.entries(typeMap)) {
      allocation[type] = {
        value,
        percentage: ((value / total) * 100).toFixed(2),
        assetCount: portfolio.assets.filter(a => a.type === type).length
      };
    }

    return allocation;
  }
}

module.exports = PortfolioService;
