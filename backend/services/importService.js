/**
 * ImportService - Handles CSV/Excel file parsing and bulk import operations
 */

const csv = require('csv-parser');
const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');

class ImportService {
  /**
   * Parse CSV file and return structured data
   * @param {string} filePath - Path to the CSV file
   * @returns {Promise<Array>} Parsed data array
   */
  static async parseCSV(filePath) {
    return new Promise((resolve, reject) => {
      const results = [];
      const errors = [];
      let rowIndex = 0;

      fs.createReadStream(filePath)
        .pipe(csv())
        .on('data', (data) => {
          rowIndex++;
          try {
            // Apply transformations first
            const transformedData = this.applyRowTransformations(data);
            // Then clean and validate the row data
            const cleanedData = this.cleanRowData(transformedData, rowIndex);
            results.push(cleanedData);
          } catch (error) {
            errors.push({
              row: rowIndex,
              error: error.message,
              data: data
            });
          }
        })
        .on('end', () => {
          // Validate unique IDs
          const uniqueIdErrors = this.validateUniqueIds(results);
          errors.push(...uniqueIdErrors);
          
          resolve({
            data: results,
            errors: errors,
            totalRows: rowIndex
          });
        })
        .on('error', (error) => {
          reject(error);
        });
    });
  }

  /**
   * Parse Excel file and return structured data
   * @param {string} filePath - Path to the Excel file
   * @returns {Promise<Array>} Parsed data array
   */
  static async parseExcel(filePath) {
    try {
      const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0]; // Use first sheet
      const worksheet = workbook.Sheets[sheetName];
      
      // Convert sheet to JSON
      const jsonData = XLSX.utils.sheet_to_json(worksheet);
      
      const results = [];
      const errors = [];
      
      jsonData.forEach((row, index) => {
        const rowIndex = index + 2; // Excel row numbers start from 2 (after header)
        try {
          // Apply transformations first
          const transformedData = this.applyRowTransformations(row);
          // Then clean and validate the row data
          const cleanedData = this.cleanRowData(transformedData, rowIndex);
          results.push(cleanedData);
        } catch (error) {
          errors.push({
            row: rowIndex,
            error: error.message,
            data: row
          });
        }
      });

      // Validate unique IDs
      const uniqueIdErrors = this.validateUniqueIds(results);
      errors.push(...uniqueIdErrors);

      return {
        data: results,
        errors: errors,
        totalRows: jsonData.length
      };
    } catch (error) {
      throw new Error(`Failed to parse Excel file: ${error.message}`);
    }
  }

  /**
   * Clean and validate row data
   * @param {Object} row - Raw row data from CSV/Excel
   * @param {number} rowIndex - Row number for error reporting
   * @returns {Object} Cleaned and validated row data
   */
  static cleanRowData(row, rowIndex) {
    // Define expected columns and their validation rules for new format
    const expectedColumns = {
      'ID': { required: true, type: 'string' },
      'Start date': { required: true, type: 'date' },
      'Maturity Date': { required: true, type: 'date' },
      'ROI': { required: true, type: 'number', min: 0, max: 100 },
      'Maturity Amount': { required: false, type: 'number', min: 0 },
      'Investment amount': { required: true, type: 'number', min: 0 },
      'Status': { required: false, type: 'string', default: 'Active' }
    };

    const cleanedRow = {
      rowIndex: rowIndex,
      type: 'Fixed Deposit' // Fixed for FD import
    };

    // Process each expected column and map to legacy field names
    for (const [key, rules] of Object.entries(expectedColumns)) {
      const value = row[key];

      // Check required fields
      if (rules.required && (!value || value.toString().trim() === '')) {
        throw new Error(`Missing required field: ${key}`);
      }

      // Set default values or null for optional fields
      if (!value || value.toString().trim() === '') {
        const mappedKey = this.mapColumnToLegacyField(key);
        if (rules.default !== undefined) {
          cleanedRow[mappedKey] = rules.default;
        } else if (!rules.required) {
          // Set null for optional empty fields
          cleanedRow[mappedKey] = null;
        }
        continue;
      }

      // Type conversion and validation
      let processedValue;
      switch (rules.type) {
        case 'string':
          processedValue = value.toString().trim();
          break;

        case 'number':
          const numValue = parseFloat(value);
          if (isNaN(numValue)) {
            throw new Error(`Invalid number format for ${key}: ${value}`);
          }
          if (rules.min !== undefined && numValue < rules.min) {
            throw new Error(`${key} must be at least ${rules.min}`);
          }
          if (rules.max !== undefined && numValue > rules.max) {
            throw new Error(`${key} must be at most ${rules.max}`);
          }
          processedValue = numValue;
          break;

        case 'date':
          const dateValue = this.parseDate(value);
          if (!dateValue) {
            throw new Error(`Invalid date format for ${key}: ${value}. Expected YYYY-MM-DD`);
          }
          processedValue = dateValue;
          break;

        default:
          processedValue = value;
      }

      // Map new column names to legacy field names
      const mappedKey = this.mapColumnToLegacyField(key);
      cleanedRow[mappedKey] = processedValue;
    }

    // Additional business logic validation
    this.validateBusinessRules(cleanedRow);

    return cleanedRow;
  }

  /**
   * Map new column names to legacy field names
   * @param {string} columnName - New column name
   * @returns {string} Legacy field name
   */
  static mapColumnToLegacyField(columnName) {
    const mapping = {
      'ID': 'name',
      'Start date': 'date',
      'Maturity Date': 'maturityDate',
      'ROI': 'interestRate',
      'Maturity Amount': 'maturityAmount',
      'Investment amount': 'amount',
      'Status': 'status'
    };
    
    return mapping[columnName] || columnName;
  }

  /**
   * Parse date from various formats
   * @param {string} dateString - Date string to parse
   * @returns {Date|null} Parsed date or null if invalid
   */
  static parseDate(dateString) {
    if (!dateString) return null;

    // Try parsing common date formats
    const formats = [
      // ISO format
      /^\d{4}-\d{2}-\d{2}$/,
      // DD/MM/YYYY
      /^\d{2}\/\d{2}\/\d{4}$/,
      // MM/DD/YYYY
      /^\d{2}\/\d{2}\/\d{4}$/,
      // DD-MM-YYYY
      /^\d{2}-\d{2}-\d{4}$/
    ];

    let parsedDate;

    // Try ISO format first (YYYY-MM-DD)
    if (formats[0].test(dateString)) {
      parsedDate = new Date(dateString);
    } else {
      // Try other formats
      parsedDate = new Date(dateString);
    }

    // Validate the date
    if (isNaN(parsedDate.getTime())) {
      return null;
    }

    return parsedDate;
  }

  /**
   * Apply transformations to a single row before validation
   * @param {Object} row - Raw row data from CSV/Excel
   * @returns {Object} Transformed row data
   */
  static applyRowTransformations(row) {
    const transformedRow = { ...row };
    
    // Transform each field value
    for (const [key, value] of Object.entries(row)) {
      if (value && value.toString().trim() !== '') {
        transformedRow[key] = this.transformFieldValue(key, value);
      }
    }
    
    return transformedRow;
  }

  /**
   * Apply data transformations to handle common formatting issues
   * @param {Array} results - Array of parsed row data
   * @returns {Array} Array of transformed row data
   */
  static applyDataTransformations(results) {
    return results.map(row => {
      const transformedRow = { ...row };
      
      // Transform each field
      for (const [originalKey, value] of Object.entries(row)) {
        // Skip internal fields
        if (originalKey === 'rowIndex' || originalKey === 'type') {
          continue;
        }
        
        // Map to legacy field name and transform
        const legacyKey = this.mapColumnToLegacyField(originalKey);
        const transformedValue = this.transformFieldValue(originalKey, value);
        
        // Update the row with transformed value
        transformedRow[legacyKey] = transformedValue;
        
        // Remove the original key if it's different from legacy key
        if (originalKey !== legacyKey && transformedRow[originalKey] !== undefined) {
          delete transformedRow[originalKey];
        }
      }
      
      return transformedRow;
    });
  }

  /**
   * Transform individual field value based on field type
   * @param {string} fieldName - Original field name
   * @param {any} value - Raw value
   * @returns {any} Transformed value
   */
  static transformFieldValue(fieldName, value) {
    if (!value || value.toString().trim() === '') {
      return value;
    }

    const stringValue = value.toString().trim();
    
    switch (fieldName) {
      case 'Start date':
      case 'Maturity Date':
        return this.transformDate(stringValue);
      
      case 'ROI':
        return this.transformPercentage(stringValue);
      
      case 'Maturity Amount':
      case 'Investment amount':
        return this.transformCurrency(stringValue);
      
      case 'Status':
        return this.transformStatus(stringValue);
      
      default:
        return stringValue;
    }
  }

  /**
   * Transform date formats to YYYY-MM-DD
   * @param {string} dateString - Raw date string
   * @returns {string} Formatted date string
   */
  static transformDate(dateString) {
    // If already in correct format, return as is
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      return dateString;
    }

    // Handle "Oct 12, 2023" format
    const monthNameMatch = dateString.match(/^([A-Za-z]{3})\s+(\d{1,2}),\s+(\d{4})$/);
    if (monthNameMatch) {
      const [, month, day, year] = monthNameMatch;
      const monthNum = this.getMonthNumber(month);
      if (monthNum) {
        return `${year}-${monthNum.padStart(2, '0')}-${day.padStart(2, '0')}`;
      }
    }

    // Try other common formats
    try {
      const date = new Date(dateString);
      if (!isNaN(date.getTime())) {
        return date.toISOString().split('T')[0];
      }
    } catch (error) {
      // Return original if can't parse
    }

    return dateString;
  }

  /**
   * Get month number from month name
   * @param {string} monthName - Month abbreviation
   * @returns {string} Month number
   */
  static getMonthNumber(monthName) {
    const months = {
      'Jan': '1', 'Feb': '2', 'Mar': '3', 'Apr': '4',
      'May': '5', 'Jun': '6', 'Jul': '7', 'Aug': '8',
      'Sep': '9', 'Oct': '10', 'Nov': '11', 'Dec': '12'
    };
    return months[monthName];
  }

  /**
   * Transform percentage values (remove % symbol)
   * @param {string} percentString - Percentage string
   * @returns {string} Number without % symbol
   */
  static transformPercentage(percentString) {
    const cleaned = percentString.replace(/%/g, '').trim();
    const num = parseFloat(cleaned);
    return !isNaN(num) ? cleaned : percentString;
  }

  /**
   * Transform currency values (remove symbols and commas)
   * @param {string} currencyString - Currency string
   * @returns {string} Clean number string
   */
  static transformCurrency(currencyString) {
    const cleaned = currencyString
      .replace(/[₹$€£¥]/g, '')
      .replace(/,/g, '')
      .replace(/\s/g, '')
      .trim();
    
    const num = parseFloat(cleaned);
    return !isNaN(num) ? cleaned : currencyString;
  }

  /**
   * Transform status values (0/1 to Closed/Active)
   * @param {string} statusString - Status string
   * @returns {string} Standardized status
   */
  static transformStatus(statusString) {
    const cleaned = statusString.toString().trim().toLowerCase();
    
    if (cleaned === '0' || cleaned === 'false') return 'Closed';
    if (cleaned === '1' || cleaned === 'true') return 'Active';
    if (cleaned === 'open') return 'Active';
    if (cleaned === 'closed') return 'Closed';
    
    return statusString;
  }

  /**
   * Validate unique IDs across all rows
   * @param {Array} results - Array of cleaned row data
   * @returns {Array} Array of error objects for duplicate IDs
   */
  static validateUniqueIds(results) {
    const idCounts = {};
    const errors = [];

    // Count occurrences of each ID
    results.forEach(row => {
      if (row.name) {
        idCounts[row.name] = (idCounts[row.name] || 0) + 1;
      }
    });

    // Find duplicates and create errors
    results.forEach(row => {
      if (row.name && idCounts[row.name] > 1) {
        errors.push({
          row: row.rowIndex,
          error: `Duplicate ID '${row.name}' found. IDs must be unique within the file.`,
          data: { ID: row.name }
        });
      }
    });

    return errors;
  }

  /**
   * Validate business rules for Fixed Deposits
   * @param {Object} row - Cleaned row data
   */
  static validateBusinessRules(row) {
    // Validate status values
    if (row.status && !['Active', 'Closed'].includes(row.status)) {
      throw new Error(`Invalid status: ${row.status}. Must be 'Active' or 'Closed'`);
    }

    // Validate maturity date is in the future (if status is Active)
    if (row.status === 'Active' || !row.status) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      if (row.maturityDate <= today) {
        throw new Error(`Maturity date must be in the future for Active FDs`);
      }
    }

    // Validate start date is not in the future
    if (row.date) {
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      
      if (row.date > today) {
        throw new Error(`Start date cannot be in the future`);
      }
    }

    // Validate maturity date is after start date
    if (row.date && row.maturityDate) {
      if (row.maturityDate <= row.date) {
        throw new Error(`Maturity date must be after start date`);
      }
    }

    // Validate investment amount is positive
    if (row.amount <= 0) {
      throw new Error(`Investment amount must be greater than 0`);
    }

    // Validate maturity amount if provided
    if (row.maturityAmount && row.maturityAmount <= row.amount) {
      throw new Error(`Maturity amount must be greater than investment amount`);
    }

    // Validate ID format (alphanumeric, no spaces)
    if (row.name && !/^[a-zA-Z0-9_-]+$/.test(row.name)) {
      throw new Error(`ID must contain only letters, numbers, hyphens, and underscores`);
    }
  }

  /**
   * Generate CSV template for Fixed Deposits
   * @returns {string} CSV template content
   */
  static generateCSVTemplate() {
    const headers = ['ID', 'Start date', 'Maturity Date', 'ROI', 'Maturity Amount', 'Investment amount', 'Status'];
    const sampleData = [
      ['FD001', '2024-01-15', '2026-12-31', '7.5', '575000', '500000', 'Active'],
      ['FD002', '2024-02-01', '2027-06-30', '8.2', '', '750000', 'Active'],
      ['FD003', '2024-01-20', '2026-08-15', '6.8', '330000', '300000', 'Active']
    ];

    let csvContent = headers.join(',') + '\n';
    sampleData.forEach(row => {
      csvContent += row.join(',') + '\n';
    });

    return csvContent;
  }

  /**
   * Validate file type and size
   * @param {Object} file - Multer file object
   * @returns {Object} Validation result
   */
  static validateFile(file) {
    const errors = [];
    
    // Check file type
    const allowedTypes = [
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ];
    
    const allowedExtensions = ['.csv', '.xls', '.xlsx'];
    const fileExtension = path.extname(file.originalname).toLowerCase();
    
    if (!allowedTypes.includes(file.mimetype) && !allowedExtensions.includes(fileExtension)) {
      errors.push('Invalid file type. Only CSV and Excel files are allowed.');
    }
    
    // Check file size (10MB limit)
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      errors.push('File size too large. Maximum size is 10MB.');
    }
    
    // Check if file is empty
    if (file.size === 0) {
      errors.push('File is empty.');
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Process file based on its type
   * @param {string} filePath - Path to the uploaded file
   * @param {string} originalName - Original filename
   * @returns {Promise<Object>} Parsed data and errors
   */
  static async processFile(filePath, originalName) {
    const extension = path.extname(originalName).toLowerCase();
    
    try {
      let result;
      
      if (extension === '.csv') {
        result = await this.parseCSV(filePath);
      } else if (['.xls', '.xlsx'].includes(extension)) {
        result = await this.parseExcel(filePath);
      } else {
        throw new Error('Unsupported file format');
      }
      
      return result;
    } finally {
      // Clean up the uploaded file
      try {
        fs.unlinkSync(filePath);
      } catch (error) {
        console.warn('Failed to cleanup uploaded file:', error.message);
      }
    }
  }

  // ==================== BANK ACCOUNT IMPORT METHODS ====================

  /**
   * Parse CSV file for Bank Account import
   * @param {string} filePath - Path to the CSV file
   * @returns {Object} Parsed data with validation results
   */
  static async parseBankAccountCSV(filePath) {
    return new Promise((resolve, reject) => {
      const results = [];
      const errors = [];
      let rowIndex = 0;

      fs.createReadStream(filePath)
        .pipe(csv())
        .on('data', (data) => {
          rowIndex++;
          try {
            // Apply transformations first
            const transformedData = this.applyBankAccountTransformations(data);
            // Then clean and validate the row data
            const cleanedData = this.cleanBankAccountRowData(transformedData, rowIndex);
            results.push(cleanedData);
          } catch (error) {
            errors.push({
              row: rowIndex,
              error: error.message,
              data: data
            });
          }
        })
        .on('end', () => {
          // Group by account name and validate chronological order
          const groupedData = this.groupByAccountName(results);
          const chronologicalErrors = this.validateChronologicalOrder(groupedData);
          errors.push(...chronologicalErrors);
          
          resolve({
            data: results,
            groupedData: groupedData,
            errors: errors,
            totalRows: rowIndex
          });
        })
        .on('error', (error) => {
          reject(error);
        });
    });
  }

  /**
   * Parse Excel file for Bank Account import
   * @param {string} filePath - Path to the Excel file
   * @returns {Object} Parsed data with validation results
   */
  static async parseBankAccountExcel(filePath) {
    try {
      const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet);
      
      const results = [];
      const errors = [];
      
      jsonData.forEach((row, index) => {
        const rowIndex = index + 2; // Excel row numbers start from 2 (after header)
        try {
          // Apply transformations first
          const transformedData = this.applyBankAccountTransformations(row);
          // Then clean and validate the row data
          const cleanedData = this.cleanBankAccountRowData(transformedData, rowIndex);
          results.push(cleanedData);
        } catch (error) {
          errors.push({
            row: rowIndex,
            error: error.message,
            data: row
          });
        }
      });

      // Group by account name and validate chronological order
      const groupedData = this.groupByAccountName(results);
      const chronologicalErrors = this.validateChronologicalOrder(groupedData);
      errors.push(...chronologicalErrors);

      return {
        data: results,
        groupedData: groupedData,
        errors: errors,
        totalRows: jsonData.length
      };
    } catch (error) {
      throw new Error(`Failed to parse Excel file: ${error.message}`);
    }
  }

  /**
   * Apply transformations to a single bank account row
   * @param {Object} row - Raw row data from CSV/Excel
   * @returns {Object} Transformed row data
   */
  static applyBankAccountTransformations(row) {
    const transformedRow = { ...row };
    
    // Transform each field value
    for (const [key, value] of Object.entries(row)) {
      if (value && value.toString().trim() !== '') {
        transformedRow[key] = this.transformBankAccountField(key, value);
      }
    }
    
    return transformedRow;
  }

  /**
   * Transform individual bank account field
   * @param {string} fieldName - Name of the field
   * @param {any} value - Raw value from CSV
   * @returns {any} Transformed value
   */
  static transformBankAccountField(fieldName, value) {
    if (!value || value.toString().trim() === '') {
      return value;
    }

    const stringValue = value.toString().trim();
    
    switch (fieldName) {
      case 'Date':
        return this.transformDate(stringValue);
      
      case 'Balance':
        return this.transformCurrency(stringValue);
      
      case 'Account Name':
        return this.transformAccountName(stringValue);
      
      default:
        return stringValue;
    }
  }

  /**
   * Transform account name (normalize spacing and special characters)
   * @param {string} accountName - Raw account name
   * @returns {string} Cleaned account name
   */
  static transformAccountName(accountName) {
    return accountName
      .trim()
      .replace(/\s+/g, '-') // Replace spaces with hyphens
      .replace(/[^a-zA-Z0-9\-_]/g, '') // Remove special characters except hyphens and underscores
      .replace(/-+/g, '-') // Replace multiple hyphens with single hyphen
      .replace(/^-|-$/g, ''); // Remove leading/trailing hyphens
  }

  /**
   * Clean and validate bank account row data
   * @param {Object} row - Raw row data
   * @param {number} rowIndex - Row number for error reporting
   * @returns {Object} Cleaned and validated row data
   */
  static cleanBankAccountRowData(row, rowIndex) {
    // Define expected columns for bank account import
    const expectedColumns = {
      'Account Name': { required: true, type: 'string' },
      'Balance': { required: true, type: 'number', min: 0 },
      'Date': { required: true, type: 'date' }
    };

    const cleanedRow = {
      rowIndex: rowIndex,
      type: 'Bank Account'
    };

    // Process each expected column
    for (const [key, rules] of Object.entries(expectedColumns)) {
      const value = row[key];

      // Check required fields
      if (rules.required && (!value || value.toString().trim() === '')) {
        throw new Error(`Missing required field: ${key}`);
      }

      // Set default values for optional fields
      if (!value || value.toString().trim() === '') {
        const mappedKey = this.mapBankAccountColumnToField(key);
        if (rules.default !== undefined) {
          cleanedRow[mappedKey] = rules.default;
        }
        continue;
      }

      // Type conversion and validation
      let processedValue;
      switch (rules.type) {
        case 'string':
          processedValue = value.toString().trim();
          break;

        case 'number':
          const numValue = parseFloat(value);
          if (isNaN(numValue)) {
            throw new Error(`Invalid number format for ${key}: ${value}`);
          }
          if (rules.min !== undefined && numValue < rules.min) {
            throw new Error(`${key} must be at least ${rules.min}`);
          }
          if (rules.max !== undefined && numValue > rules.max) {
            throw new Error(`${key} must be at most ${rules.max}`);
          }
          processedValue = numValue;
          break;

        case 'date':
          const dateValue = this.parseDate(value);
          if (!dateValue) {
            throw new Error(`Invalid date format for ${key}: ${value}. Expected YYYY-MM-DD`);
          }
          processedValue = dateValue;
          break;

        default:
          processedValue = value;
      }

      // Map column names to internal field names
      const mappedKey = this.mapBankAccountColumnToField(key);
      cleanedRow[mappedKey] = processedValue;
    }

    // Additional business logic validation
    this.validateBankAccountBusinessRules(cleanedRow);

    return cleanedRow;
  }

  /**
   * Map bank account column names to internal field names
   * @param {string} columnName - Column name from CSV
   * @returns {string} Internal field name
   */
  static mapBankAccountColumnToField(columnName) {
    const mapping = {
      'Account Name': 'name',
      'Balance': 'amount',
      'Date': 'date'
    };
    
    return mapping[columnName] || columnName;
  }

  /**
   * Group bank account data by account name
   * @param {Array} data - Array of bank account records
   * @returns {Object} Grouped data by account name
   */
  static groupByAccountName(data) {
    const grouped = {};
    
    data.forEach(record => {
      const accountName = record.name;
      if (!grouped[accountName]) {
        grouped[accountName] = [];
      }
      grouped[accountName].push(record);
    });

    // Sort each account's records by date
    for (const accountName in grouped) {
      grouped[accountName].sort((a, b) => new Date(a.date) - new Date(b.date));
    }

    return grouped;
  }

  /**
   * Validate chronological order for each account
   * @param {Object} groupedData - Data grouped by account name
   * @returns {Array} Array of chronological validation errors
   */
  static validateChronologicalOrder(groupedData) {
    const errors = [];

    for (const [accountName, records] of Object.entries(groupedData)) {
      const dates = records.map(r => r.date.getTime());
      const uniqueDates = new Set(dates);

      // Check for duplicate dates within same account
      if (dates.length !== uniqueDates.size) {
        const duplicates = dates.filter((date, index) => dates.indexOf(date) !== index);
        const duplicateDateStrings = [...new Set(duplicates)].map(d => new Date(d).toISOString().split('T')[0]);
        
        errors.push({
          account: accountName,
          error: `Duplicate dates found for account ${accountName}: ${duplicateDateStrings.join(', ')}`,
          type: 'chronological_violation'
        });
      }

      // Validate chronological order (should already be sorted, but double-check)
      for (let i = 1; i < records.length; i++) {
        if (records[i].date <= records[i-1].date) {
          errors.push({
            account: accountName,
            error: `Date ${records[i].date.toISOString().split('T')[0]} must be after ${records[i-1].date.toISOString().split('T')[0]} for account ${accountName}`,
            row: records[i].rowIndex,
            type: 'chronological_violation'
          });
        }
      }
    }

    return errors;
  }

  /**
   * Validate business rules for bank account data
   * @param {Object} row - Cleaned row data
   */
  static validateBankAccountBusinessRules(row) {
    // Validate account name format
    if (row.name && !/^[a-zA-Z0-9\-_]+$/.test(row.name)) {
      throw new Error(`Invalid account name format: ${row.name}. Only letters, numbers, hyphens, and underscores allowed`);
    }

    // Validate balance is not negative
    if (row.amount < 0) {
      throw new Error(`Balance cannot be negative: ${row.amount}`);
    }

    // Validate date is not in future
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    
    if (row.date > today) {
      throw new Error(`Date cannot be in the future: ${row.date.toISOString().split('T')[0]}`);
    }
  }

  /**
   * Generate CSV template for Bank Account import
   * @returns {string} CSV template content
   */
  static generateBankAccountCSVTemplate() {
    const headers = ['Account Name', 'Balance', 'Date'];
    const sampleData = [
      ['HDFC-Savings-001', '50000', '2023-06-01'],
      ['HDFC-Savings-001', '75000', '2023-07-01'],
      ['HDFC-Savings-001', '85000', '2023-08-01'],
      ['SBI-Current-002', '200000', '2023-06-15'],
      ['SBI-Current-002', '180000', '2023-07-15'],
      ['ICICI-Savings-003', '100000', '2023-06-01']
    ];

    let csvContent = headers.join(',') + '\n';
    sampleData.forEach(row => {
      csvContent += row.join(',') + '\n';
    });

    return csvContent;
  }

  /**
   * Clean up uploaded file
   * @param {string} filePath - Path to the uploaded file
   */
  static cleanupUploadedFile(filePath) {
    if (filePath) {
      try {
        fs.unlinkSync(filePath);
        console.log(`Cleaned up uploaded file: ${filePath}`);
      } catch (error) {
        console.warn('Failed to cleanup uploaded file:', error.message);
      }
    }
  }
}

module.exports = ImportService;
