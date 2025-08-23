/**
 * Transaction Model - Handles transaction-related data operations
 * Part of the Model layer in MVC architecture
 */

import ApiService from './ApiService.js';

class TransactionModel {
  /**
   * Create a new transaction
   * @param {Object} transactionData - Transaction data
   * @returns {Promise<Object>} Created transaction
   */
  static async create(transactionData) {
    return await ApiService.post('/api/transactions', transactionData);
  }

  /**
   * Delete a transaction permanently
   * This will also reverse the transaction's effect on the asset value
   * @param {string} transactionId - Transaction ID
   * @returns {Promise<Object>} Deletion result
   */
  static async delete(transactionId) {
    return await ApiService.delete(`/api/transactions/${transactionId}`);
  }

  /**
   * Validate transaction data before submission
   * @param {Object} transactionData - Transaction data to validate
   * @returns {Object} Validation result {isValid: boolean, errors: array}
   */
  static validateTransactionData(transactionData) {
    const errors = [];

    if (!transactionData.assetId) {
      errors.push('Asset ID is required');
    }

    if (!transactionData.type) {
      errors.push('Transaction type is required');
    }

    if (!['Credit', 'Debit', 'Update'].includes(transactionData.type)) {
      errors.push('Invalid transaction type');
    }

    if (transactionData.amount === undefined || transactionData.amount === null) {
      errors.push('Amount is required');
    }

    if (isNaN(transactionData.amount) || transactionData.amount < 0) {
      errors.push('Amount must be a valid positive number');
    }

    if (!transactionData.date) {
      errors.push('Transaction date is required');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Check if transaction is a credit transaction
   * @param {Object} transaction - Transaction object
   * @returns {boolean} True if transaction is credit
   */
  static isCredit(transaction) {
    return transaction.type === 'Credit' || 
           (transaction.type === 'Update' && transaction.amount > 0);
  }

  /**
   * Get transaction icon class
   * @param {Object} transaction - Transaction object
   * @returns {string} FontAwesome icon class
   */
  static getTransactionIcon(transaction) {
    if (transaction.amount === 0) {
      return 'fa-info-circle text-gray-500';
    }
    return this.isCredit(transaction) ? 'fa-arrow-up text-green-500' : 'fa-arrow-down text-red-500';
  }

  /**
   * Get transaction display amount with sign
   * @param {Object} transaction - Transaction object
   * @returns {string} Formatted amount with appropriate sign
   */
  static getDisplayAmount(transaction) {
    if (transaction.amount === 0) {
      return '0';
    }
    
    if (transaction.type === 'Update' && transaction.amount === 0) {
      return '0';
    }

    const isCredit = this.isCredit(transaction);
    const sign = transaction.type !== 'Update' || transaction.amount === 0 
      ? (isCredit ? (transaction.amount > 0 ? '+' : '') : '-') 
      : '';
    
    return `${sign}${Math.abs(transaction.amount)}`;
  }

  /**
   * Get transaction color class
   * @param {Object} transaction - Transaction object
   * @returns {string} CSS color class
   */
  static getTransactionColorClass(transaction) {
    if (transaction.amount === 0) {
      return 'text-gray-500';
    }
    return this.isCredit(transaction) ? 'text-green-500' : 'text-red-500';
  }

  /**
   * Format transaction date for display
   * @param {string|Date} date - Transaction date
   * @returns {string} Formatted date string
   */
  static formatDate(date) {
    return new Date(date).toLocaleString('en-US', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  }
}

export default TransactionModel;
