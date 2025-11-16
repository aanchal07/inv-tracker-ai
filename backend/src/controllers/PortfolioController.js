/**
 * PortfolioController - HTTP handlers for portfolio endpoints
 * 
 * Handles portfolio-level requests for summary, capital gains, allocation, and performance data.
 */

class PortfolioController {
  constructor(portfolioService) {
    this.portfolioService = portfolioService;
  }

  /**
   * GET /api/portfolio/summary - Get complete portfolio summary
   */
  async getSummary(req, res) {
    try {
      const summary = await this.portfolioService.getPortfolioSummary();
      res.status(200).json(summary);
    } catch (error) {
      console.error('Error getting portfolio summary:', error);
      res.status(500).json({ message: error.message });
    }
  }

  /**
   * GET /api/portfolio/capital-gains - Get capital gains breakdown
   */
  async getCapitalGains(req, res) {
    try {
      const gains = await this.portfolioService.getCapitalGains();
      res.status(200).json(gains);
    } catch (error) {
      console.error('Error getting capital gains:', error);
      res.status(500).json({ message: error.message });
    }
  }

  /**
   * GET /api/portfolio/allocation - Get asset allocation breakdown
   */
  async getAllocation(req, res) {
    try {
      const allocation = await this.portfolioService.getAssetAllocation();
      res.status(200).json(allocation);
    } catch (error) {
      console.error('Error getting asset allocation:', error);
      res.status(500).json({ message: error.message });
    }
  }

  /**
   * GET /api/portfolio/performance - Get performance metrics
   */
  async getPerformance(req, res) {
    try {
      const performance = await this.portfolioService.getPerformanceMetrics();
      res.status(200).json(performance);
    } catch (error) {
      console.error('Error getting performance metrics:', error);
      res.status(500).json({ message: error.message });
    }
  }

  /**
   * GET /api/portfolio/comparison - Get portfolio comparison data
   */
  async getComparison(req, res) {
    try {
      const comparison = await this.portfolioService.getPortfolioComparison();
      res.status(200).json(comparison);
    } catch (error) {
      console.error('Error getting portfolio comparison:', error);
      res.status(500).json({ message: error.message });
    }
  }

  /**
   * GET /api/portfolio/details - Get detailed portfolio breakdown
   */
  async getDetails(req, res) {
    try {
      const details = await this.portfolioService.getPortfolioDetails();
      res.status(200).json(details);
    } catch (error) {
      console.error('Error getting portfolio details:', error);
      res.status(500).json({ message: error.message });
    }
  }
}

module.exports = PortfolioController;
