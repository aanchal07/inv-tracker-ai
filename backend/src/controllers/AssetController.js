/**
 * AssetController - HTTP request handlers for asset operations
 * 
 * Receives HTTP requests, validates input, delegates to AssetService,
 * and returns JSON responses. No business logic here.
 */

class AssetController {
  /**
   * @param {AssetService} assetService - Business logic layer
   */
  constructor(assetService) {
    this.assetService = assetService;
  }

  /**
   * POST /api/assets
   * Create a new asset with initial transaction
   */
  async create(req, res) {
    try {
      const { name, type, amount, metadata, date } = req.body;

      // Validate required fields
      if (!name || !type || !metadata) {
        return res.status(400).json({ message: "Missing required fields: name, type, metadata" });
      }

      // Validate type-specific metadata
      if (type === 'Stock') {
        const { quantity, stockValueUSD, usdToINRRate } = metadata;
        if (quantity === undefined || stockValueUSD === undefined || usdToINRRate === undefined) {
          return res.status(400).json({ 
            message: "For stocks, quantity, stockValueUSD, and usdToINRRate are required in metadata." 
          });
        }
      }

      if (type === 'Mutual Fund') {
        const { units, nav } = metadata;
        if (units === undefined || nav === undefined) {
          return res.status(400).json({ 
            message: "For mutual funds, units and nav are required in metadata." 
          });
        }
      }

      // Delegate to service
      const asset = await this.assetService.create({ name, type, amount, metadata, date });
      res.status(201).json(asset);
    } catch (error) {
      console.error('Error creating asset:', error);
      res.status(500).json({ message: error.message || "Failed to create asset" });
    }
  }

  /**
   * PUT /api/assets/:id
   * Update an asset
   */
  async update(req, res) {
    try {
      const { id } = req.params;
      const { name, type, metadata } = req.body;

      const asset = await this.assetService.updateAsset(id, { name, type, metadata });
      res.json(asset);
    } catch (error) {
      if (error.message === "Asset not found") {
        return res.status(404).json({ message: error.message });
      }
      if (error.message.includes("Invalid ID")) {
        return res.status(400).json({ message: "Invalid Asset ID" });
      }
      console.error('Error updating asset:', error);
      res.status(500).json({ message: error.message || "Failed to update asset" });
    }
  }

  /**
   * DELETE /api/assets/:id
   * Soft delete an asset (mark as deleted)
   */
  async delete(req, res) {
    try {
      const { id } = req.params;
      await this.assetService.deleteAsset(id);
      res.status(204).send();
    } catch (error) {
      if (error.message === "Asset not found") {
        return res.status(404).json({ message: error.message });
      }
      if (error.message.includes("Invalid ID")) {
        return res.status(400).json({ message: "Invalid Asset ID" });
      }
      console.error('Error deleting asset:', error);
      res.status(500).json({ message: error.message || "Failed to delete asset" });
    }
  }

  /**
   * DELETE /api/assets/:id/permanent
   * Permanently delete an asset and all its transactions
   */
  async permanentlyDelete(req, res) {
    try {
      const { id } = req.params;
      const result = await this.assetService.permanentlyDeleteAsset(id);
      res.status(200).json(result);
    } catch (error) {
      if (error.message === "Asset not found") {
        return res.status(404).json({ message: error.message });
      }
      if (error.message.includes("Invalid ID")) {
        return res.status(400).json({ message: "Invalid Asset ID" });
      }
      console.error('Error permanently deleting asset:', error);
      res.status(500).json({ message: error.message || "Failed to permanently delete asset" });
    }
  }

  /**
   * GET /api/summary
   * Get portfolio summary (assets, transactions, distribution, totals)
   */
  async getSummary(req, res) {
    try {
      const summary = await this.assetService.getPortfolioSummary();
      res.json(summary);
    } catch (error) {
      console.error('Error getting portfolio summary:', error);
      res.status(500).json({ message: error.message || "Failed to get portfolio summary" });
    }
  }

  /**
   * GET /api/chart-data
   * Get historical chart data for portfolio or specific asset
   */
  async getChartData(req, res) {
    try {
      const { assetId } = req.query;
      const data = await this.assetService.getChartData(assetId || null);
      res.json(data);
    } catch (error) {
      console.error('Error getting chart data:', error);
      res.status(500).json({ message: error.message || "Failed to get chart data" });
    }
  }
}

module.exports = AssetController;
