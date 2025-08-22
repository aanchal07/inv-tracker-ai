/**
 * BankAccountService - Handles bank account operations and balance updates
 * Part of the Model layer in MVC architecture
 */

class BankAccountService {
  constructor(db) {
    this.db = db;
    this.assetsCollection = db.collection('assets');
    this.transactionsCollection = db.collection('transactions');
  }

  /**
   * Process bank account import data (grouped by account)
   * @param {Object} groupedData - Data grouped by account name
   * @returns {Object} Processing results with successes and failures
   */
  async processBankAccountImport(groupedData) {
    const results = {
      successful: [],
      failed: [],
      summary: {
        accountsProcessed: 0,
        transactionsCreated: 0,
        accountsCreated: 0,
        accountsUpdated: 0
      }
    };

    for (const [accountName, records] of Object.entries(groupedData)) {
      try {
        const accountResult = await this.processAccountUpdates(accountName, records);
        results.successful.push(accountResult);
        
        // Update summary
        results.summary.accountsProcessed++;
        results.summary.transactionsCreated += accountResult.transactionsCreated;
        if (accountResult.isNewAccount) {
          results.summary.accountsCreated++;
        } else {
          results.summary.accountsUpdated++;
        }
        
      } catch (error) {
        console.error(`Failed to process account ${accountName}:`, error);
        results.failed.push({
          accountName,
          error: error.message,
          records: records.length
        });
      }
    }

    return results;
  }

  /**
   * Process multiple balance updates for a single account
   * @param {string} accountName - Name of the account
   * @param {Array} records - Array of balance records sorted by date
   * @returns {Object} Processing result for this account
   */
  async processAccountUpdates(accountName, records) {
    // Check if account already exists
    const existingAccount = await this.assetsCollection.findOne({ 
      name: accountName, 
      type: 'Bank Account' 
    });

    let accountId;
    let isNewAccount = false;
    let transactionsCreated = 0;

    if (!existingAccount) {
      // Create new account with first record
      const firstRecord = records[0];
      accountId = await this.createBankAccount(accountName, firstRecord);
      isNewAccount = true;
      transactionsCreated = 1;
      
      // Process remaining records as updates
      for (let i = 1; i < records.length; i++) {
        await this.createBalanceUpdateTransaction(accountId, records[i], records[i-1].amount);
        transactionsCreated++;
      }
    } else {
      // Account exists - validate new updates are after existing data
      accountId = existingAccount._id;
      const latestDate = await this.getLatestBalanceDate(accountId);
      
      // Validate all new records are after latest existing date
      for (const record of records) {
        if (record.date <= latestDate) {
          throw new Error(`Date ${record.date.toISOString().split('T')[0]} must be after latest existing date ${latestDate.toISOString().split('T')[0]} for account ${accountName}`);
        }
      }
      
      // Get previous balance for the first update
      let previousBalance = existingAccount.amount || 0;
      
      // Create balance update transactions
      for (const record of records) {
        await this.createBalanceUpdateTransaction(accountId, record, previousBalance);
        previousBalance = record.amount;
        transactionsCreated++;
      }
    }

    // Update account's current balance to the latest amount
    const latestRecord = records[records.length - 1];
    await this.updateAccountCurrentBalance(accountId, latestRecord.amount, latestRecord.date);

    return {
      accountName,
      accountId: accountId.toString(),
      isNewAccount,
      transactionsCreated,
      latestBalance: latestRecord.amount,
      latestDate: latestRecord.date,
      recordsProcessed: records.length
    };
  }

  /**
   * Create a new bank account
   * @param {string} accountName - Name of the account
   * @param {Object} initialRecord - First balance record
   * @returns {ObjectId} Created account ID
   */
  async createBankAccount(accountName, initialRecord) {
    const bankAccount = {
      name: accountName,
      type: 'Bank Account',
      date: initialRecord.date,
      amount: initialRecord.amount,
      currentValue: initialRecord.amount, // For frontend compatibility
      createdAt: initialRecord.date, // For frontend compatibility
      status: 'Active',
      metadata: {
        accountType: 'Generic',
        isTestData: false,
        lastUpdated: initialRecord.date,
        transactionCount: 1
      }
    };

    const result = await this.assetsCollection.insertOne(bankAccount);
    
    // Create initial transaction
    await this.createInitialTransaction(result.insertedId, initialRecord);
    
    console.log(`Created new bank account: ${accountName} with initial balance: ${initialRecord.amount}`);
    return result.insertedId;
  }

  /**
   * Create initial transaction for new bank account
   * @param {ObjectId} accountId - Account ID
   * @param {Object} record - Initial balance record
   */
  async createInitialTransaction(accountId, record) {
    const transaction = {
      assetId: accountId, // Store as ObjectId for proper lookup
      type: 'Credit',
      amount: record.amount,
      date: record.date,
      description: 'Initial investment',
      metadata: {
        isImported: true,
        importType: 'bank_account',
        balanceUpdate: true
      }
    };

    await this.transactionsCollection.insertOne(transaction);
  }

  /**
   * Create balance update transaction
   * @param {ObjectId} accountId - Account ID
   * @param {Object} record - New balance record
   * @param {number} previousBalance - Previous balance amount
   */
  async createBalanceUpdateTransaction(accountId, record, previousBalance) {
    const transaction = {
      assetId: accountId, // Store as ObjectId for proper lookup
      type: 'Update',
      amount: record.amount,
      previousAmount: previousBalance,
      date: record.date,
      description: `Balance update: ${previousBalance} → ${record.amount}`,
      metadata: {
        isImported: true,
        importType: 'bank_account',
        balanceUpdate: true,
        balanceChange: record.amount - previousBalance
      }
    };

    await this.transactionsCollection.insertOne(transaction);
    console.log(`Balance update for account ${accountId}: ${previousBalance} → ${record.amount}`);
  }

  /**
   * Update account's current balance and metadata
   * @param {ObjectId} accountId - Account ID
   * @param {number} newBalance - New current balance
   * @param {Date} updateDate - Date of the update
   */
  async updateAccountCurrentBalance(accountId, newBalance, updateDate) {
    const transactionCount = await this.transactionsCollection.countDocuments({
      assetId: accountId // Query with ObjectId since we now store it as ObjectId
    });

    await this.assetsCollection.updateOne(
      { _id: accountId },
      {
        $set: {
          amount: newBalance,
          currentValue: newBalance, // For frontend compatibility
          'metadata.lastUpdated': updateDate,
          'metadata.transactionCount': transactionCount
        }
      }
    );
  }

  /**
   * Get the latest balance date for an account
   * @param {ObjectId} accountId - Account ID
   * @returns {Date} Latest balance date
   */
  async getLatestBalanceDate(accountId) {
    const latestTransaction = await this.transactionsCollection
      .findOne(
        { assetId: accountId }, // Query with ObjectId since we now store it as ObjectId
        { sort: { date: -1 } }
      );
    
    return latestTransaction ? latestTransaction.date : new Date(0);
  }

  /**
   * Get balance history for an account
   * @param {string} accountId - Account ID
   * @returns {Array} Array of balance history records
   */
  async getAccountBalanceHistory(accountId) {
    const { ObjectId } = require('mongodb');
    const transactions = await this.transactionsCollection
      .find({ assetId: new ObjectId(accountId) }) // Convert string to ObjectId for query
      .sort({ date: 1 })
      .toArray();
    
    return transactions.map(transaction => ({
      date: transaction.date,
      balance: transaction.amount,
      previousBalance: transaction.previousAmount || 0,
      change: transaction.metadata?.balanceChange || 0,
      type: transaction.type,
      description: transaction.description
    }));
  }

  /**
   * Validate that new updates are chronologically valid
   * @param {string} accountId - Account ID
   * @param {Date} newDate - New date to validate
   * @returns {boolean} Whether the date is valid
   */
  async validateUpdateSequence(accountId, newDate) {
    const latestDate = await this.getLatestBalanceDate(accountId);
    return newDate > latestDate;
  }

  /**
   * Get all bank accounts with their latest balances
   * @returns {Array} Array of bank account summaries
   */
  async getAllBankAccounts() {
    const accounts = await this.assetsCollection
      .find({ type: 'Bank Account' })
      .sort({ name: 1 })
      .toArray();
    
    return accounts.map(account => ({
      id: account._id.toString(),
      name: account.name,
      currentBalance: account.amount,
      lastUpdated: account.metadata?.lastUpdated || account.date,
      transactionCount: account.metadata?.transactionCount || 0,
      status: account.status,
      createdDate: account.date
    }));
  }

  /**
   * Get bank account statistics
   * @returns {Object} Statistics summary
   */
  async getBankAccountStatistics() {
    const accounts = await this.getAllBankAccounts();
    
    const totalBalance = accounts.reduce((sum, account) => sum + account.currentBalance, 0);
    const totalAccounts = accounts.length;
    const activeAccounts = accounts.filter(acc => acc.status === 'Active').length;
    
    return {
      totalAccounts,
      activeAccounts,
      totalBalance,
      averageBalance: totalAccounts > 0 ? totalBalance / totalAccounts : 0,
      accounts: accounts.slice(0, 5) // Top 5 accounts for dashboard
    };
  }
}

module.exports = BankAccountService;
