/**
 * DataTransformationService - Handles automatic data transformations for import
 * Part of the Model layer in MVC architecture
 */

class DataTransformationService {
  /**
   * Transform raw import data to match expected format
   * @param {Array} rawData - Array of raw row objects from CSV/Excel
   * @returns {Array} Transformed data array
   */
  static transformImportData(rawData) {
    return rawData.map((row, index) => {
      const transformedRow = { ...row };
      
      // Transform each field
      for (const [key, value] of Object.entries(transformedRow)) {
        transformedRow[key] = this.transformField(key, value);
      }
      
      return transformedRow;
    });
  }

  /**
   * Transform individual field based on its type and content
   * @param {string} fieldName - Name of the field
   * @param {any} value - Raw value from CSV
   * @returns {any} Transformed value
   */
  static transformField(fieldName, value) {
    if (!value || value.toString().trim() === '') {
      return value;
    }

    const stringValue = value.toString().trim();
    
    // Transform based on field name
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
   * Transform various date formats to YYYY-MM-DD
   * @param {string} dateString - Raw date string
   * @returns {string} Formatted date string
   */
  static transformDate(dateString) {
    // If already in YYYY-MM-DD format, return as is
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      return dateString;
    }

    // Try to parse various date formats
    const patterns = [
      // Oct 12, 2023 → 2023-10-12
      {
        regex: /^([A-Za-z]{3})\s+(\d{1,2}),\s+(\d{4})$/,
        transform: (match) => {
          const [, month, day, year] = match;
          const monthNum = this.getMonthNumber(month);
          return `${year}-${monthNum.padStart(2, '0')}-${day.padStart(2, '0')}`;
        }
      },
      // 12 Oct 2023 → 2023-10-12
      {
        regex: /^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/,
        transform: (match) => {
          const [, day, month, year] = match;
          const monthNum = this.getMonthNumber(month);
          return `${year}-${monthNum.padStart(2, '0')}-${day.padStart(2, '0')}`;
        }
      },
      // 12/10/2023 or 10/12/2023 → assume DD/MM/YYYY
      {
        regex: /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/,
        transform: (match) => {
          const [, day, month, year] = match;
          return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
        }
      },
      // 2023/10/12 → 2023-10-12
      {
        regex: /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/,
        transform: (match) => {
          const [, year, month, day] = match;
          return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
        }
      }
    ];

    // Try each pattern
    for (const pattern of patterns) {
      const match = dateString.match(pattern.regex);
      if (match) {
        try {
          const transformed = pattern.transform(match);
          // Validate the date
          const testDate = new Date(transformed);
          if (!isNaN(testDate.getTime())) {
            return transformed;
          }
        } catch (error) {
          continue;
        }
      }
    }

    // If no pattern matches, try JavaScript Date parsing as fallback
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
   * Convert month name to number
   * @param {string} monthName - Month abbreviation (e.g., 'Oct', 'Nov')
   * @returns {string} Month number as string
   */
  static getMonthNumber(monthName) {
    const months = {
      'Jan': '1', 'Feb': '2', 'Mar': '3', 'Apr': '4',
      'May': '5', 'Jun': '6', 'Jul': '7', 'Aug': '8',
      'Sep': '9', 'Oct': '10', 'Nov': '11', 'Dec': '12'
    };
    return months[monthName] || monthName;
  }

  /**
   * Transform percentage values (remove % symbol)
   * @param {string} percentString - Percentage string (e.g., '7.20%')
   * @returns {string} Number without % symbol
   */
  static transformPercentage(percentString) {
    // Remove % symbol and any whitespace
    const cleaned = percentString.replace(/%/g, '').trim();
    
    // Validate it's a number
    const num = parseFloat(cleaned);
    if (!isNaN(num)) {
      return cleaned;
    }
    
    return percentString;
  }

  /**
   * Transform currency values (remove currency symbols and commas)
   * @param {string} currencyString - Currency string (e.g., '₹1,144,900.00')
   * @returns {string} Clean number string
   */
  static transformCurrency(currencyString) {
    // Remove currency symbols (₹, $, €, etc.), commas, and whitespace
    const cleaned = currencyString
      .replace(/[₹$€£¥]/g, '')  // Remove currency symbols
      .replace(/,/g, '')         // Remove commas
      .replace(/\s/g, '')        // Remove spaces
      .trim();
    
    // Validate it's a number
    const num = parseFloat(cleaned);
    if (!isNaN(num)) {
      return cleaned;
    }
    
    return currencyString;
  }

  /**
   * Transform status values (0/1 to Closed/Active)
   * @param {string} statusString - Status string
   * @returns {string} Standardized status
   */
  static transformStatus(statusString) {
    const cleaned = statusString.toString().trim().toLowerCase();
    
    // Handle numeric codes
    if (cleaned === '0' || cleaned === 'false') {
      return 'Closed';
    }
    if (cleaned === '1' || cleaned === 'true') {
      return 'Active';
    }
    
    // Handle text values
    if (cleaned === 'open' || cleaned === 'active') {
      return 'Active';
    }
    if (cleaned === 'closed' || cleaned === 'inactive') {
      return 'Closed';
    }
    
    // Return original if no transformation needed
    return statusString;
  }

  /**
   * Get transformation summary for user feedback
   * @param {Array} originalData - Original data before transformation
   * @param {Array} transformedData - Data after transformation
   * @returns {Object} Summary of transformations applied
   */
  static getTransformationSummary(originalData, transformedData) {
    const summary = {
      totalRows: originalData.length,
      transformations: {
        dates: 0,
        percentages: 0,
        currencies: 0,
        statuses: 0
      },
      examples: []
    };

    originalData.forEach((originalRow, index) => {
      const transformedRow = transformedData[index];
      
      for (const [key, originalValue] of Object.entries(originalRow)) {
        const transformedValue = transformedRow[key];
        
        if (originalValue !== transformedValue && originalValue && transformedValue) {
          // Count transformations
          if (key.includes('date') || key.includes('Date')) {
            summary.transformations.dates++;
          } else if (key === 'ROI') {
            summary.transformations.percentages++;
          } else if (key.includes('amount') || key.includes('Amount')) {
            summary.transformations.currencies++;
          } else if (key === 'Status') {
            summary.transformations.statuses++;
          }
          
          // Add example (limit to 5 examples)
          if (summary.examples.length < 5) {
            summary.examples.push({
              field: key,
              original: originalValue,
              transformed: transformedValue
            });
          }
        }
      }
    });

    return summary;
  }

  /**
   * Validate if data appears to need transformation
   * @param {Array} data - Raw data array
   * @returns {Object} Analysis of data that might need transformation
   */
  static analyzeDataForTransformation(data) {
    if (!data || data.length === 0) {
      return { needsTransformation: false, issues: [] };
    }

    const issues = [];
    const sampleRow = data[0];

    // Check for common formatting issues
    for (const [key, value] of Object.entries(sampleRow)) {
      if (!value) continue;
      
      const stringValue = value.toString();
      
      // Check dates
      if (key.includes('date') || key.includes('Date')) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(stringValue)) {
          issues.push({
            field: key,
            issue: 'Date format needs standardization',
            example: stringValue
          });
        }
      }
      
      // Check percentages
      if (key === 'ROI' && stringValue.includes('%')) {
        issues.push({
          field: key,
          issue: 'Percentage symbol will be removed',
          example: stringValue
        });
      }
      
      // Check currency
      if ((key.includes('amount') || key.includes('Amount')) && 
          (/[₹$€£¥]/.test(stringValue) || /,/.test(stringValue))) {
        issues.push({
          field: key,
          issue: 'Currency symbols and commas will be removed',
          example: stringValue
        });
      }
      
      // Check status
      if (key === 'Status' && /^[01]$/.test(stringValue)) {
        issues.push({
          field: key,
          issue: 'Numeric status will be converted to text',
          example: stringValue
        });
      }
    }

    return {
      needsTransformation: issues.length > 0,
      issues: issues
    };
  }
}

export default DataTransformationService;
