/**
 * Stock Import Service - Handles bulk stock import functionality
 * Includes chronological validation similar to bank account imports
 */

const fs = require('fs');
const csv = require('csv-parser');
const XLSX = require('xlsx');
const path = require('path');

class StockImportService {
  /**
   * Parse stock CSV file and return structured data with validation
   * @param {string} filePath - Path to the CSV file
   * @returns {Promise<Object>} Parsed data with validation results
   */
  static async parseStockCSV(filePath) {
    return new Promise((resolve, reject) => {
      const results = [];
      const errors = [];
      let rowIndex = 0;

      fs.createReadStream(filePath)
        .pipe(csv())
        .on('data', (row) => {
          rowIndex++;
          try {
            const cleanedRow = this.cleanAndValidateRow(row, rowIndex);
            if (cleanedRow.isValid) {
              results.push(cleanedRow.data);
            } else {
              errors.push(...cleanedRow.errors);
            }
          } catch (error) {
            errors.push({
              row: rowIndex,
              error: `Failed to process row: ${error.message}`,
              type: 'parsing_error'
            });
          }
        })
        .on('end', () => {
          try {
            // Group by ticker symbol and validate chronological order
            const groupedData = this.groupByTicker(results);
            const chronologicalErrors = this.validateChronologicalOrder(groupedData);
            errors.push(...chronologicalErrors);

            resolve({
              data: results,
              groupedData,
              errors,
              totalRows: rowIndex,
              validRows: results.length,
              invalidRows: errors.filter(e => e.type !== 'chronological_violation').length,
              chronologicalErrors: errors.filter(e => e.type === 'chronological_violation').length
            });
          } catch (error) {
            reject(error);
          }
        })
        .on('error', (error) => {
          reject(error);
        });
    });
  }

  /**
   * Parse stock Excel file and return structured data with validation
   * @param {string} filePath - Path to the Excel file
   * @returns {Promise<Object>} Parsed data with validation results
   */
  static async parseStockExcel(filePath) {
    try {
      const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet);

      const results = [];
      const errors = [];

      jsonData.forEach((row, index) => {
        const rowIndex = index + 2; // Excel rows start from 2 (after header)
        try {
          const cleanedRow = this.cleanAndValidateRow(row, rowIndex);
          if (cleanedRow.isValid) {
            results.push(cleanedRow.data);
          } else {
            errors.push(...cleanedRow.errors);
          }
        } catch (error) {
          errors.push({
            row: rowIndex,
            error: `Failed to process row: ${error.message}`,
            type: 'parsing_error'
          });
        }
      });

      // Group by ticker symbol and validate chronological order
      const groupedData = this.groupByTicker(results);
      const chronologicalErrors = this.validateChronologicalOrder(groupedData);
      errors.push(...chronologicalErrors);

      return {
        data: results,
        groupedData,
        errors,
        totalRows: jsonData.length,
        validRows: results.length,
        invalidRows: errors.filter(e => e.type !== 'chronological_violation').length,
        chronologicalErrors: errors.filter(e => e.type === 'chronological_violation').length
      };
    } catch (error) {
      throw new Error(`Failed to parse Excel file: ${error.message}`);
    }
  }

  /**
   * Clean and validate a single row of stock data
   * @param {Object} row - Raw row data
   * @param {number} rowIndex - Row index for error reporting
   * @returns {Object} Validation result with cleaned data or errors
   */
  static cleanAndValidateRow(row, rowIndex) {
    const errors = [];
    const cleanedData = {};

    // Map and clean fields
    const fieldMappings = {
      'Stock': ['stock', 'ticker', 'symbol', 'Stock'],
      'Units': ['units', 'quantity', 'shares', 'Units'],
      'Date': ['date', 'Date'],
      'Stock_Price_USD': ['stock_price_usd', 'price', 'stock_price', 'Stock_Price_USD', 'Stock price'],
      'USD_to_INR': ['usd_to_inr', 'exchange_rate', 'rate', 'USD_to_INR', 'USD -> INR']
    };

    // Extract and validate ticker
    const ticker = this.findFieldValue(row, fieldMappings.Stock);
    if (!ticker || !ticker.trim()) {
      errors.push({
        row: rowIndex,
        field: 'Stock',
        error: 'Stock ticker is required',
        type: 'validation_error'
      });
    } else {
      cleanedData.ticker = ticker.trim().toUpperCase();
      cleanedData.name = cleanedData.ticker; // Asset name same as ticker
    }

    // Extract and validate units
    const units = this.findFieldValue(row, fieldMappings.Units);
    const unitsNum = parseFloat(units);
    if (!units || isNaN(unitsNum) || unitsNum <= 0) {
      errors.push({
        row: rowIndex,
        field: 'Units',
        error: 'Valid number of units is required (must be positive)',
        type: 'validation_error'
      });
    } else {
      cleanedData.units = unitsNum;
    }

    // Extract and validate date
    const dateStr = this.findFieldValue(row, fieldMappings.Date);
    if (!dateStr) {
      errors.push({
        row: rowIndex,
        field: 'Date',
        error: 'Date is required',
        type: 'validation_error'
      });
    } else {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) {
        errors.push({
          row: rowIndex,
          field: 'Date',
          error: 'Invalid date format. Use YYYY-MM-DD',
          type: 'validation_error'
        });
      } else {
        cleanedData.date = date;
        cleanedData.dateString = date.toISOString().split('T')[0];
      }
    }

    // Extract and validate stock price USD
    const priceStr = this.findFieldValue(row, fieldMappings.Stock_Price_USD);
    const price = parseFloat(priceStr);
    if (!priceStr || isNaN(price) || price <= 0) {
      errors.push({
        row: rowIndex,
        field: 'Stock_Price_USD',
        error: 'Valid stock price in USD is required (must be positive)',
        type: 'validation_error'
      });
    } else {
      cleanedData.stockPriceUSD = price;
    }

    // Extract and validate USD to INR rate
    const rateStr = this.findFieldValue(row, fieldMappings.USD_to_INR);
    const rate = parseFloat(rateStr);
    if (!rateStr || isNaN(rate) || rate <= 0) {
      errors.push({
        row: rowIndex,
        field: 'USD_to_INR',
        error: 'Valid USD to INR exchange rate is required (must be positive)',
        type: 'validation_error'
      });
    } else {
      cleanedData.usdToINRRate = rate;
    }

    // Calculate total value in INR if all required fields are valid
    if (cleanedData.units && cleanedData.stockPriceUSD && cleanedData.usdToINRRate) {
      cleanedData.totalValueINR = cleanedData.units * cleanedData.stockPriceUSD * cleanedData.usdToINRRate;
    }

    // Add row index for reference
    cleanedData.rowIndex = rowIndex;

    return {
      isValid: errors.length === 0,
      data: cleanedData,
      errors: errors
    };
  }

  /**
   * Find field value from row using multiple possible field names
   * @param {Object} row - Row data
   * @param {Array} fieldNames - Possible field names
   * @returns {string|null} Field value or null if not found
   */
  static findFieldValue(row, fieldNames) {
    for (const fieldName of fieldNames) {
      if (row[fieldName] !== undefined && row[fieldName] !== null && row[fieldName] !== '') {
        return String(row[fieldName]).trim();
      }
    }
    return null;
  }

  /**
   * Group stock data by ticker symbol
   * @param {Array} data - Array of cleaned stock records
   * @returns {Object} Data grouped by ticker symbol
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
      grouped[ticker].sort((a, b) => a.date - b.date);
    });

    return grouped;
  }

  /**
   * Validate chronological order for each stock ticker
   * @param {Object} groupedData - Data grouped by ticker symbol
   * @returns {Array} Array of chronological validation errors
   */
  static validateChronologicalOrder(groupedData) {
    const errors = [];

    for (const [ticker, records] of Object.entries(groupedData)) {
      const dates = records.map(r => r.date.getTime());
      const uniqueDates = new Set(dates);

      // Check for duplicate dates within same ticker
      if (dates.length !== uniqueDates.size) {
        const duplicates = dates.filter((date, index) => dates.indexOf(date) !== index);
        const duplicateDateStrings = [...new Set(duplicates)].map(d => new Date(d).toISOString().split('T')[0]);
        
        errors.push({
          ticker: ticker,
          error: `Duplicate dates found for stock ${ticker}: ${duplicateDateStrings.join(', ')}`,
          type: 'chronological_violation'
        });
      }

      // Validate chronological order (should already be sorted, but double-check)
      for (let i = 1; i < records.length; i++) {
        if (records[i].date <= records[i-1].date) {
          errors.push({
            ticker: ticker,
            error: `Date ${records[i].dateString} must be after ${records[i-1].dateString} for stock ${ticker}`,
            row: records[i].rowIndex,
            type: 'chronological_violation'
          });
        }
      }
    }

    return errors;
  }

  /**
   * Validate stock import data against existing database records
   * @param {Object} db - Database connection
   * @param {Object} groupedData - Data grouped by ticker symbol
   * @returns {Promise<Array>} Array of validation errors
   */
  static async validateAgainstExistingData(db, groupedData) {
    const errors = [];

    for (const [ticker, records] of Object.entries(groupedData)) {
      try {
        // Find existing stock asset
        const existingAsset = await db.collection('assets').findOne({
          'metadata.ticker': ticker,
          type: 'Stock'
        });

        if (existingAsset) {
          // Get latest transaction date for this stock
          const latestTransaction = await db.collection('transactions')
            .findOne(
              { assetId: existingAsset._id },
              { sort: { date: -1 } }
            );

          if (latestTransaction) {
            const latestDate = new Date(latestTransaction.date);
            
            // Check if any new dates are not after the latest existing date
            for (const record of records) {
              if (record.date <= latestDate) {
                errors.push({
                  ticker: ticker,
                  error: `Date ${record.dateString} must be after existing latest date ${latestDate.toISOString().split('T')[0]} for stock ${ticker}`,
                  row: record.rowIndex,
                  type: 'chronological_violation'
                });
              }
            }
          }
        }
      } catch (error) {
        console.error(`Error validating existing data for ${ticker}:`, error);
        errors.push({
          ticker: ticker,
          error: `Failed to validate against existing data: ${error.message}`,
          type: 'database_error'
        });
      }
    }

    return errors;
  }

  /**
   * Execute bulk stock import
   * @param {Object} db - Database connection
   * @param {Object} groupedData - Validated and grouped stock data
   * @returns {Promise<Object>} Import result
   */
  static async executeBulkImport(db, groupedData) {
    const results = {
      stocksCreated: 0,
      stocksUpdated: 0,
      transactionsCreated: 0,
      errors: []
    };

    console.log('Starting stock import without transactions (development mode)');
    
    // Use sequential operations for development/standalone MongoDB
    try {
      await this._processStockData(db, groupedData, results);
    } catch (error) {
      console.error('Import failed:', error);
      throw new Error(`Import failed: ${error.message}`);
    }

    return results;
  }

  /**
   * Process stock data without transactions
   * @param {Object} db - Database connection
   * @param {Object} groupedData - Validated and grouped stock data
   * @param {Object} results - Results object to populate
   */
  static async _processStockData(db, groupedData, results) {

    for (const [ticker, records] of Object.entries(groupedData)) {
      try {
        // Check if stock asset already exists
        let stockAsset = await db.collection('assets').findOne({
          'metadata.ticker': ticker,
          type: 'Stock'
        });

        let isNewStock = false;
        let previousValue = 0;

        if (!stockAsset) {
          // Create new stock asset using the first record
          const firstRecord = records[0];
          stockAsset = {
            name: ticker,
            type: 'Stock',
            createdAt: firstRecord.date,
            currentValue: firstRecord.totalValueINR,
            status: 'Active',
            metadata: {
              ticker: ticker,
              quantity: firstRecord.units,
              stockValueUSD: firstRecord.stockPriceUSD,
              usdToINRRate: firstRecord.usdToINRRate
            }
          };

          const insertResult = await db.collection('assets').insertOne(stockAsset);
          stockAsset._id = insertResult.insertedId;
          results.stocksCreated++;
          isNewStock = true;
        } else {
          results.stocksUpdated++;
          // Get the current value from the existing asset to calculate net changes
          previousValue = stockAsset.currentValue || 0;
        }

        // Create transactions for each record
        for (let i = 0; i < records.length; i++) {
          const record = records[i];
          let transactionAmount;

          if (isNewStock && i === 0) {
            // For the first transaction of a new stock, use the full amount
            transactionAmount = record.totalValueINR;
          } else {
            // For all other transactions (existing stock or subsequent transactions), 
            // calculate the net change from the previous value
            transactionAmount = record.totalValueINR - previousValue;
          }

          // Update previousValue for next iteration
          previousValue = record.totalValueINR;

          const transaction = {
            assetId: stockAsset._id,
            type: 'Update',
            amount: transactionAmount,
            date: record.date,
            description: `Stock update: ${record.units} units at $${record.stockPriceUSD} (Rate: ${record.usdToINRRate})`,
            metadata: {
              units: record.units,
              stockPriceUSD: record.stockPriceUSD,
              usdToINRRate: record.usdToINRRate,
              ticker: ticker,
              totalValue: record.totalValueINR // Store the absolute total for reference
            }
          };

          await db.collection('transactions').insertOne(transaction);
          results.transactionsCreated++;
        }

        // Update asset with latest values from last record
        const lastRecord = records[records.length - 1];
        await db.collection('assets').updateOne(
          { _id: stockAsset._id },
          {
            $set: {
              currentValue: lastRecord.totalValueINR,
              'metadata.quantity': lastRecord.units,
              'metadata.stockValueUSD': lastRecord.stockPriceUSD,
              'metadata.usdToINRRate': lastRecord.usdToINRRate
            }
          }
        );

      } catch (error) {
        console.error(`Error processing stock ${ticker}:`, error);
        results.errors.push({
          ticker: ticker,
          error: `Failed to process stock: ${error.message}`
        });
        // Continue processing other stocks even if one fails
      }
    }
  }

  /**
   * Clean up uploaded file
   * @param {string} filePath - Path to file to delete
   */
  static cleanupUploadedFile(filePath) {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (error) {
      console.error('Error cleaning up file:', error);
    }
  }

  /**
   * Generate CSV template for stock import
   * @returns {string} CSV template content
   */
  static generateCSVTemplate() {
    return `Stock,Units,Date,Stock_Price_USD,USD_to_INR
AAPL,10,2024-01-15,150.00,83.50
AAPL,5,2024-02-01,155.00,83.20
GOOGL,3,2024-01-20,140.00,83.50
MSFT,8,2024-01-25,380.00,83.30
# Note: Dates must be in chronological order for each stock
# Ensure dates are newer than any existing records for the same stock
# Format: Stock ticker, Number of units, Date (YYYY-MM-DD), Price per share in USD, USD to INR exchange rate`;
  }
}

module.exports = StockImportService;
