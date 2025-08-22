/**
 * ImportModel - Handles bulk import operations
 * Part of the Model layer in MVC architecture
 */

import ApiService from './ApiService.js';

class ImportModel {
  /**
   * Download CSV template for Fixed Deposits
   * @returns {Promise<Blob>} CSV file blob
   */
  static async downloadTemplate() {
    try {
      const response = await fetch('/api/import/template');
      if (!response.ok) {
        throw new Error(`Failed to download template: ${response.statusText}`);
      }
      return await response.blob();
    } catch (error) {
      console.error('Error downloading template:', error);
      throw error;
    }
  }

  /**
   * Preview import file (parse without saving to database)
   * @param {File} file - CSV or Excel file to preview
   * @returns {Promise<Object>} Preview result with parsed data and errors
   */
  static async previewImport(file) {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/import/preview', {
        method: 'POST',
        body: formData
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Preview failed');
      }

      return result;
    } catch (error) {
      console.error('Error previewing import:', error);
      throw error;
    }
  }

  /**
   * Perform bulk import of Fixed Deposit assets
   * @param {File} file - CSV or Excel file to import
   * @returns {Promise<Object>} Import result with success/failure details
   */
  static async bulkImport(file) {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/assets/bulk-import', {
        method: 'POST',
        body: formData
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Import failed');
      }

      return result;
    } catch (error) {
      console.error('Error during bulk import:', error);
      throw error;
    }
  }

  /**
   * Validate file before upload
   * @param {File} file - File to validate
   * @returns {Object} Validation result {isValid: boolean, errors: array}
   */
  static validateFile(file) {
    const errors = [];

    // Check if file exists
    if (!file) {
      errors.push('No file selected');
      return { isValid: false, errors };
    }

    // Check file type
    const allowedTypes = [
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ];

    const allowedExtensions = ['.csv', '.xls', '.xlsx'];
    const fileName = file.name.toLowerCase();
    const hasValidExtension = allowedExtensions.some(ext => fileName.endsWith(ext));

    if (!allowedTypes.includes(file.type) && !hasValidExtension) {
      errors.push('Invalid file type. Only CSV and Excel files (.csv, .xls, .xlsx) are allowed.');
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
   * Format file size for display
   * @param {number} bytes - File size in bytes
   * @returns {string} Formatted file size
   */
  static formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Get file icon based on file type
   * @param {string} fileName - Name of the file
   * @returns {string} FontAwesome icon class
   */
  static getFileIcon(fileName) {
    const extension = fileName.split('.').pop().toLowerCase();
    
    switch (extension) {
      case 'csv':
        return 'fas fa-file-csv';
      case 'xlsx':
      case 'xls':
        return 'fas fa-file-excel';
      default:
        return 'fas fa-file';
    }
  }

  /**
   * Download file from blob
   * @param {Blob} blob - File blob
   * @param {string} filename - Desired filename
   */
  static downloadFile(blob, filename) {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }

  /**
   * Generate summary statistics for import results
   * @param {Object} importResult - Result from bulkImport or previewImport
   * @returns {Object} Summary statistics
   */
  static generateImportSummary(importResult) {
    const {
      data = [],
      errors = [],
      results = null,
      summary = null,
      totalRows = 0
    } = importResult;

    // For preview results
    if (!results && !summary) {
      return {
        totalRows: totalRows,
        validRows: data.length,
        invalidRows: errors.length,
        successRate: totalRows > 0 ? ((data.length / totalRows) * 100).toFixed(1) : '0',
        hasErrors: errors.length > 0,
        canProceed: data.length > 0
      };
    }

    // For import results
    if (summary) {
      return {
        totalRows: summary.totalRows,
        successful: summary.successful,
        failed: summary.failed,
        parseErrors: summary.parseErrors,
        successRate: summary.totalRows > 0 ? ((summary.successful / summary.totalRows) * 100).toFixed(1) : '0',
        hasErrors: summary.failed > 0 || summary.parseErrors > 0,
        completed: true
      };
    }

    return {
      totalRows: 0,
      validRows: 0,
      invalidRows: 0,
      successRate: '0',
      hasErrors: false,
      canProceed: false
    };
  }

  /**
   * Format import errors for display
   * @param {Array} errors - Array of error objects
   * @returns {Array} Formatted error messages
   */
  static formatImportErrors(errors) {
    return errors.map(error => ({
      row: error.row,
      message: error.error,
      data: error.data,
      severity: error.row ? 'error' : 'warning'
    }));
  }

  /**
   * Clear all data from the application
   * @returns {Promise<Object>} Clear operation result
   */
  static async clearAllData() {
    try {
      const response = await fetch('/api/clear-all-data', {
        method: 'DELETE'
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Failed to clear data');
      }

      return result;
    } catch (error) {
      console.error('Error clearing all data:', error);
      throw error;
    }
  }
}

export default ImportModel;
