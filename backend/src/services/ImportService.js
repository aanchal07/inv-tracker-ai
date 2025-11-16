/**
 * ImportService - Bulk import of assets from CSV/Excel files
 * 
 * Handles file parsing, data validation, preview generation, and bulk asset creation.
 * Depends on AssetService and file I/O capabilities.
 */

const csv = require('csv-parser');
const XLSX = require('xlsx');
const fs = require('fs');

class ImportService {
  constructor(assetService) {
    this.assetService = assetService;
  }

  /**
   * Parse CSV file and return structured data
   * @param {string} filePath - Path to the CSV file
   * @returns {Promise<Object>} Parsed data with results, errors, and summary
   */
  async parseCSV(filePath) {
    return new Promise((resolve, reject) => {
      const results = [];
      const errors = [];
      let rowIndex = 0;

      fs.createReadStream(filePath)
        .pipe(csv())
        .on('data', (data) => {
          rowIndex++;
          try {
            const cleanedData = this._cleanRowData(data, rowIndex);
            results.push(cleanedData);
          } catch (error) {
            errors.push({
              row: rowIndex,
              error: error.message,
              data
            });
          }
        })
        .on('end', () => {
          resolve({
            data: results,
            errors,
            totalRows: rowIndex,
            successCount: results.length,
            errorCount: errors.length
          });
        })
        .on('error', (error) => {
          reject(new Error(`Failed to parse CSV: ${error.message}`));
        });
    });
  }

  /**
   * Parse Excel file and return structured data
   * @param {string} filePath - Path to the Excel file
   * @returns {Promise<Object>} Parsed data with results, errors, and summary
   */
  async parseExcel(filePath) {
    try {
      const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet);

      const results = [];
      const errors = [];

      jsonData.forEach((row, index) => {
        const rowIndex = index + 2;
        try {
          const cleanedData = this._cleanRowData(row, rowIndex);
          results.push(cleanedData);
        } catch (error) {
          errors.push({
            row: rowIndex,
            error: error.message,
            data: row
          });
        }
      });

      return {
        data: results,
        errors,
        totalRows: jsonData.length,
        successCount: results.length,
        errorCount: errors.length
      };
    } catch (error) {
      throw new Error(`Failed to parse Excel file: ${error.message}`);
    }
  }

  /**
   * Get import preview without creating assets
   * @param {Array} parsedData - Parsed data from file
   * @returns {Object} Preview with summary and sample
   */
  getImportPreview(parsedData) {
    const summary = {
      totalRows: parsedData.length,
      byType: {},
      estimatedTotalValue: 0,
      sampleRows: parsedData.slice(0, 3)
    };

    for (const row of parsedData) {
      const type = row.type || 'Unknown';
      if (!summary.byType[type]) {
        summary.byType[type] = 0;
      }
      summary.byType[type]++;

      if (row.amount) {
        summary.estimatedTotalValue += row.amount;
      }
    }

    return summary;
  }

  /**
   * Perform bulk import of assets
   * @param {Array} parsedData - Parsed data from file
   * @param {Object} options - Import options (e.g., updateExisting, dryRun)
   * @returns {Promise<Object>} Import result with successes and failures
   */
  async performBulkImport(parsedData, options = {}) {
    const { updateExisting = false, dryRun = false } = options;
    const results = {
      successful: [],
      failed: [],
      summary: {
        total: parsedData.length,
        created: 0,
        updated: 0,
        failed: 0
      }
    };

    for (let i = 0; i < parsedData.length; i++) {
      const row = parsedData[i];
      try {
        // Validate row has required fields
        this._validateAssetData(row);

        if (dryRun) {
          // Simulate asset creation
          results.successful.push({
            rowIndex: row.rowIndex,
            name: row.name,
            type: row.type,
            amount: row.amount,
            status: 'SIMULATED'
          });
          results.summary.created++;
        } else {
          // Actually create the asset
          const assetData = this._mapRowToAssetData(row);
          const asset = await this.assetService.create(assetData);

          results.successful.push({
            rowIndex: row.rowIndex,
            assetId: asset.id,
            name: asset.name,
            type: asset.type,
            status: 'CREATED'
          });
          results.summary.created++;
        }
      } catch (error) {
        results.failed.push({
          rowIndex: row.rowIndex,
          name: row.name || 'Unknown',
          error: error.message
        });
        results.summary.failed++;
      }
    }

    return results;
  }

  /**
   * Validate if file type is supported
   * @param {string} filePath - File path
   * @returns {boolean} True if supported
   */
  isSupportedFileType(filePath) {
    const ext = filePath.toLowerCase().split('.').pop();
    return ['csv', 'xlsx', 'xls'].includes(ext);
  }

  /**
   * Get file type from path
   * @param {string} filePath - File path
   * @returns {string} File type (csv, xlsx, xls)
   */
  getFileType(filePath) {
    return filePath.toLowerCase().split('.').pop();
  }

  /**
   * Clean and validate a single row
   * @private
   * @param {Object} row - Raw row data
   * @param {number} rowIndex - Row number
   * @returns {Object} Cleaned row
   */
  _cleanRowData(row, rowIndex) {
    const cleaned = {
      rowIndex,
      name: this._cleanString(row.name || row.Name || row.Asset),
      type: this._cleanString(row.type || row.Type || row.AssetType),
      amount: this._cleanNumber(row.amount || row.Amount || row.Value),
      date: this._cleanDate(row.date || row.Date || row.CreatedDate)
    };

    // Validate required fields
    if (!cleaned.name) {
      throw new Error('Asset name is required');
    }
    if (!cleaned.type) {
      throw new Error('Asset type is required');
    }
    if (cleaned.amount === null) {
      throw new Error('Asset amount is required');
    }

    // Validate amount is positive
    if (cleaned.amount <= 0) {
      throw new Error('Asset amount must be greater than 0');
    }

    // Handle type-specific metadata
    if (cleaned.type === 'Stock') {
      cleaned.metadata = {
        quantity: this._cleanNumber(row.quantity || row.Quantity) || 1,
        stockValueUSD: this._cleanNumber(row.stockValueUSD || row.StockValueUSD) || cleaned.amount,
        usdToINRRate: this._cleanNumber(row.usdToINRRate || row.ExchangeRate) || 83
      };
    } else if (cleaned.type === 'MutualFund') {
      cleaned.metadata = {
        units: this._cleanNumber(row.units || row.Units) || 1,
        nav: this._cleanNumber(row.nav || row.NAV) || cleaned.amount
      };
    } else if (cleaned.type === 'FixedDeposit') {
      cleaned.metadata = {
        interestRate: this._cleanNumber(row.interestRate || row.InterestRate) || 6,
        maturityDate: this._cleanDate(row.maturityDate || row.MaturityDate),
        status: this._cleanString(row.status || row.Status) || 'Active'
      };
    }

    return cleaned;
  }

  /**
   * Clean string value
   * @private
   */
  _cleanString(value) {
    if (!value) return null;
    return value.toString().trim();
  }

  /**
   * Clean number value
   * @private
   */
  _cleanNumber(value) {
    if (value === null || value === undefined) return null;
    const num = parseFloat(value);
    return isNaN(num) ? null : num;
  }

  /**
   * Clean date value
   * @private
   */
  _cleanDate(value) {
    if (!value) return null;
    const date = new Date(value);
    return isNaN(date.getTime()) ? null : date;
  }

  /**
   * Validate asset data has required fields
   * @private
   */
  _validateAssetData(row) {
    if (!row.name) {
      throw new Error('Asset name is required');
    }
    if (!row.type) {
      throw new Error('Asset type is required');
    }
    if (!row.amount || row.amount <= 0) {
      throw new Error('Asset amount must be positive');
    }

    // Validate type
    const validTypes = ['Stock', 'MutualFund', 'FixedDeposit', 'BankAccount'];
    if (!validTypes.includes(row.type)) {
      throw new Error(`Invalid asset type: ${row.type}`);
    }
  }

  /**
   * Map row data to asset creation payload
   * @private
   */
  _mapRowToAssetData(row) {
    return {
      name: row.name,
      type: row.type,
      amount: row.amount,
      date: row.date,
      metadata: row.metadata || {}
    };
  }
}

module.exports = ImportService;
