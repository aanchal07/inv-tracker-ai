/**
 * BankAccountModel - Handles bank account operations and data management
 * Part of the Model layer in MVC architecture
 */

class BankAccountModel {
  static baseUrl = '/api/bank-accounts';

  /**
   * Get all bank accounts
   * @returns {Promise<Array>} Array of bank accounts
   */
  static async getAllBankAccounts() {
    try {
      const response = await fetch(this.baseUrl);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      return await response.json();
    } catch (error) {
      console.error('Error fetching bank accounts:', error);
      throw new Error(`Failed to fetch bank accounts: ${error.message}`);
    }
  }

  /**
   * Get bank account statistics
   * @returns {Promise<Object>} Statistics object
   */
  static async getBankAccountStatistics() {
    try {
      const response = await fetch(`${this.baseUrl}/statistics`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      return await response.json();
    } catch (error) {
      console.error('Error fetching bank account statistics:', error);
      throw new Error(`Failed to fetch statistics: ${error.message}`);
    }
  }

  /**
   * Get balance history for a bank account
   * @param {string} accountId - Account ID
   * @returns {Promise<Object>} Balance history object
   */
  static async getBalanceHistory(accountId) {
    try {
      const response = await fetch(`${this.baseUrl}/${accountId}/history`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      return await response.json();
    } catch (error) {
      console.error('Error fetching balance history:', error);
      throw new Error(`Failed to fetch balance history: ${error.message}`);
    }
  }

  /**
   * Preview bank account import file
   * @param {File} file - CSV/Excel file to preview
   * @returns {Promise<Object>} Preview result with data and errors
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
      console.error('Error previewing bank account import:', error);
      throw new Error(`Failed to preview import: ${error.message}`);
    }
  }

  /**
   * Execute bank account bulk import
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
      console.error('Error importing bank accounts:', error);
      throw new Error(`Failed to import bank accounts: ${error.message}`);
    }
  }

  /**
   * Download bank account CSV template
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
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = 'bank_accounts_template.csv';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Error downloading template:', error);
      throw new Error(`Failed to download template: ${error.message}`);
    }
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

    // Group data by account to check patterns
    const accountGroups = {};
    data.forEach(record => {
      if (!accountGroups[record.name]) {
        accountGroups[record.name] = [];
      }
      accountGroups[record.name].push(record);
    });

    // Check for potential issues
    Object.entries(accountGroups).forEach(([accountName, records]) => {
      // Check for large balance jumps
      for (let i = 1; i < records.length; i++) {
        const prev = records[i-1].amount;
        const curr = records[i].amount;
        const change = Math.abs(curr - prev);
        const percentChange = (change / prev) * 100;
        
        if (percentChange > 100) { // More than 100% change
          issues.push({
            type: 'large_balance_change',
            account: accountName,
            message: `Large balance change detected: ${prev.toLocaleString('en-IN')} → ${curr.toLocaleString('en-IN')} (${percentChange.toFixed(1)}% change)`,
            severity: 'warning'
          });
        }
      }

      // Check for too many records for single account
      if (records.length > 12) {
        issues.push({
          type: 'many_records',
          account: accountName,
          message: `Account has ${records.length} records. Consider splitting into multiple imports.`,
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
   * Format balance amount for display
   * @param {number} amount - Balance amount
   * @returns {string} Formatted amount
   */
  static formatBalance(amount) {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  }

  /**
   * Calculate balance change percentage
   * @param {number} oldBalance - Previous balance
   * @param {number} newBalance - New balance
   * @returns {number} Percentage change
   */
  static calculateChangePercentage(oldBalance, newBalance) {
    if (oldBalance === 0) return newBalance > 0 ? 100 : 0;
    return ((newBalance - oldBalance) / oldBalance) * 100;
  }

  /**
   * Group import data by account name for display
   * @param {Array} data - Import data
   * @returns {Object} Grouped data
   */
  static groupDataByAccount(data) {
    const grouped = {};
    
    data.forEach(record => {
      if (!grouped[record.name]) {
        grouped[record.name] = [];
      }
      grouped[record.name].push(record);
    });

    // Sort each group by date
    Object.keys(grouped).forEach(accountName => {
      grouped[accountName].sort((a, b) => new Date(a.date) - new Date(b.date));
    });

    return grouped;
  }

  /**
   * Get summary statistics for import data
   * @param {Array} data - Import data
   * @returns {Object} Summary statistics
   */
  static getImportSummary(data) {
    if (!data || data.length === 0) {
      return {
        totalRecords: 0,
        accountCount: 0,
        totalBalance: 0,
        averageBalance: 0,
        dateRange: null
      };
    }

    const accountNames = [...new Set(data.map(r => r.name))];
    const dates = data.map(r => new Date(r.date));
    
    // Get latest balance per account (not sum of all balances)
    const latestBalancePerAccount = {};
    data.forEach(record => {
      const accountName = record.name;
      const recordDate = new Date(record.date);
      
      if (!latestBalancePerAccount[accountName] || 
          recordDate > new Date(latestBalancePerAccount[accountName].date)) {
        latestBalancePerAccount[accountName] = record;
      }
    });
    
    const latestBalances = Object.values(latestBalancePerAccount).map(r => r.amount);
    const totalBalance = latestBalances.reduce((sum, bal) => sum + bal, 0);
    
    return {
      totalRecords: data.length,
      accountCount: accountNames.length,
      totalBalance: totalBalance,
      averageBalance: latestBalances.length > 0 ? totalBalance / latestBalances.length : 0,
      dateRange: {
        earliest: new Date(Math.min(...dates)),
        latest: new Date(Math.max(...dates))
      }
    };
  }
}

export default BankAccountModel;
