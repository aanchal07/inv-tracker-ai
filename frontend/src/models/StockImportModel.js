/**
 * Stock Import Model - Handles stock import operations
 * Part of the Model layer in MVC architecture
 */

class StockImportModel {
  static baseUrl = '/api/stocks';

  /**
   * Preview stock import data
   * @param {File} file - CSV/Excel file to preview
   * @returns {Promise<Object>} Preview result with validation
   */
  static async previewImport(file) {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${this.baseUrl}/import/preview`, {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error previewing stock import:', error);
      throw new Error(`Failed to preview import: ${error.message}`);
    }
  }

  /**
   * Execute stock bulk import
   * @param {File} file - CSV/Excel file to import
   * @returns {Promise<Object>} Import result
   */
  static async bulkImport(file) {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${this.baseUrl}/bulk-import`, {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error importing stocks:', error);
      throw new Error(`Failed to import stocks: ${error.message}`);
    }
  }

  /**
   * Download stock CSV template
   * @returns {Promise<void>} Downloads the template file
   */
  static async downloadTemplate() {
    try {
      const response = await fetch(`${this.baseUrl}/template`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'stocks_template.csv';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading stock template:', error);
      throw new Error(`Failed to download template: ${error.message}`);
    }
  }

  /**
   * Get import summary statistics
   * @param {Array} data - Array of import records
   * @returns {Object} Summary statistics
   */
  static getImportSummary(data) {
    if (!data || data.length === 0) {
      return {
        totalRecords: 0,
        uniqueStocks: 0,
        dateRange: null,
        totalValue: 0
      };
    }

    const uniqueStocks = new Set(data.map(record => record.ticker)).size;
    const dates = data.map(record => new Date(record.date)).sort((a, b) => a - b);
    const dateRange = dates.length > 0 ? {
      start: dates[0].toISOString().split('T')[0],
      end: dates[dates.length - 1].toISOString().split('T')[0]
    } : null;

    const totalValue = data.reduce((sum, record) => sum + (record.totalValueINR || 0), 0);

    return {
      totalRecords: data.length,
      uniqueStocks,
      dateRange,
      totalValue
    };
  }

  /**
   * Validate import data for common issues
   * @param {Array} data - Array of import records
   * @returns {Object} Validation result with issues
   */
  static validateImportData(data) {
    const issues = [];
    
    if (!data || data.length === 0) {
      return { hasIssues: false, issues: [] };
    }

    // Group data by ticker to check patterns
    const stockGroups = {};
    data.forEach(record => {
      if (!stockGroups[record.ticker]) {
        stockGroups[record.ticker] = [];
      }
      stockGroups[record.ticker].push(record);
    });

    // Check for potential issues
    Object.entries(stockGroups).forEach(([ticker, records]) => {
      // Check for large price jumps
      for (let i = 1; i < records.length; i++) {
        const prevPrice = records[i-1].stockPriceUSD;
        const currPrice = records[i].stockPriceUSD;
        const change = Math.abs(currPrice - prevPrice);
        const percentChange = (change / prevPrice) * 100;
        
        if (percentChange > 50) { // More than 50% price change
          issues.push({
            type: 'large_price_change',
            ticker: ticker,
            message: `Large price change detected for ${ticker}: $${prevPrice} → $${currPrice} (${percentChange.toFixed(1)}% change)`,
            severity: 'warning'
          });
        }
      }

      // Check for large quantity changes
      for (let i = 1; i < records.length; i++) {
        const prevUnits = records[i-1].units;
        const currUnits = records[i].units;
        const change = Math.abs(currUnits - prevUnits);
        const percentChange = (change / prevUnits) * 100;
        
        if (percentChange > 200) { // More than 200% quantity change
          issues.push({
            type: 'large_quantity_change',
            ticker: ticker,
            message: `Large quantity change detected for ${ticker}: ${prevUnits} → ${currUnits} units (${percentChange.toFixed(1)}% change)`,
            severity: 'warning'
          });
        }
      }

      // Check for too many records for single stock
      if (records.length > 20) {
        issues.push({
          type: 'many_records',
          ticker: ticker,
          message: `Stock ${ticker} has ${records.length} records. Consider splitting into multiple imports.`,
          severity: 'info'
        });
      }

      // Check for unusual exchange rate variations
      const rates = records.map(r => r.usdToINRRate);
      const minRate = Math.min(...rates);
      const maxRate = Math.max(...rates);
      const rateVariation = ((maxRate - minRate) / minRate) * 100;
      
      if (rateVariation > 10) { // More than 10% variation in exchange rates
        issues.push({
          type: 'exchange_rate_variation',
          ticker: ticker,
          message: `High exchange rate variation for ${ticker}: ${minRate.toFixed(2)} to ${maxRate.toFixed(2)} (${rateVariation.toFixed(1)}% variation)`,
          severity: 'info'
        });
      }
    });

    return {
      hasIssues: issues.length > 0,
      issues: issues
    };
  }

  /**
   * Format stock value for display
   * @param {number} value - Stock value in INR
   * @returns {string} Formatted value
   */
  static formatValue(value) {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  }

  /**
   * Format stock price in USD for display
   * @param {number} price - Price in USD
   * @returns {string} Formatted price
   */
  static formatUSDPrice(price) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(price);
  }

  /**
   * Group stock data by ticker symbol
   * @param {Array} data - Array of stock records
   * @returns {Object} Data grouped by ticker
   */
  static groupByTicker(data) {
    const grouped = {};
    
    data.forEach(record => {
      if (!grouped[record.ticker]) {
        grouped[record.ticker] = [];
      }
      grouped[record.ticker].push(record);
    });

    // Sort each group by date
    Object.keys(grouped).forEach(ticker => {
      grouped[ticker].sort((a, b) => new Date(a.date) - new Date(b.date));
    });

    return grouped;
  }

  /**
   * Validate chronological order within stock groups
   * @param {Object} groupedData - Data grouped by ticker
   * @returns {Array} Array of chronological errors
   */
  static validateChronologicalOrder(groupedData) {
    const errors = [];

    for (const [ticker, records] of Object.entries(groupedData)) {
      // Check for duplicate dates
      const dates = records.map(r => r.dateString);
      const uniqueDates = new Set(dates);
      
      if (dates.length !== uniqueDates.size) {
        const duplicates = dates.filter((date, index) => dates.indexOf(date) !== index);
        const uniqueDuplicates = [...new Set(duplicates)];
        
        errors.push({
          ticker: ticker,
          error: `Duplicate dates found for stock ${ticker}: ${uniqueDuplicates.join(', ')}`,
          type: 'chronological_violation',
          severity: 'error'
        });
      }

      // Check chronological order
      for (let i = 1; i < records.length; i++) {
        const prevDate = new Date(records[i-1].date);
        const currDate = new Date(records[i].date);
        
        if (currDate <= prevDate) {
          errors.push({
            ticker: ticker,
            error: `Date ${records[i].dateString} must be after ${records[i-1].dateString} for stock ${ticker}`,
            type: 'chronological_violation',
            severity: 'error'
          });
        }
      }
    }

    return errors;
  }

  /**
   * Get error severity styling class
   * @param {string} severity - Error severity level
   * @returns {string} CSS classes for styling
   */
  static getErrorSeverityClass(severity) {
    switch (severity) {
      case 'error': return 'text-red-600 bg-red-50 border-red-200';
      case 'warning': return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'info': return 'text-blue-600 bg-blue-50 border-blue-200';
      default: return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  }

  /**
   * Check if import can proceed based on errors
   * @param {Array} errors - Array of validation errors
   * @param {number} validRows - Number of valid rows
   * @returns {boolean} Whether import can proceed
   */
  static canProceedWithImport(errors, validRows) {
    const blockingErrors = errors.filter(error => 
      error.type === 'chronological_violation' || 
      error.type === 'validation_error' ||
      error.type === 'database_error' ||
      error.severity === 'error'
    );
    
    return validRows > 0 && blockingErrors.length === 0;
  }
}

export default StockImportModel;
