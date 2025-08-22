/**
 * BankAccountImportPreview - Preview component for bank account import
 * Part of the View layer in MVC architecture
 */

import React, { useState } from 'react';
import BankAccountModel from '../../models/BankAccountModel';

const BankAccountImportPreview = ({ previewData, onImport, onBack, isLoading }) => {
  const [showDetails, setShowDetails] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState(null);

  if (!previewData) return null;

  const { data, groupedData, errors, totalRows, validRows, invalidRows, chronologicalErrors } = previewData;
  
  // Get summary statistics
  const summary = BankAccountModel.getImportSummary(data);
  const validation = BankAccountModel.validateImportData(data);
  
  const hasErrors = errors.length > 0;
  const canImport = validRows > 0 && !hasErrors;

  const handleImport = () => {
    if (canImport) {
      onImport();
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getErrorSeverityColor = (severity) => {
    switch (severity) {
      case 'error': return 'text-red-600 bg-red-50 border-red-200';
      case 'warning': return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'info': return 'text-blue-600 bg-blue-50 border-blue-200';
      default: return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  return (
    <div className="bank-account-import-preview">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Import Preview</h2>
          <p className="text-gray-600">Review your bank account data before importing</p>
        </div>
        <button
          onClick={onBack}
          className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50"
        >
          ← Back
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="text-sm font-medium text-gray-500">Total Records</div>
          <div className="text-2xl font-bold text-gray-900">{totalRows}</div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="text-sm font-medium text-gray-500">Accounts</div>
          <div className="text-2xl font-bold text-blue-600">{summary.accountCount}</div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="text-sm font-medium text-gray-500">Valid Records</div>
          <div className="text-2xl font-bold text-green-600">{validRows}</div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="text-sm font-medium text-gray-500">Total Balance</div>
          <div className="text-2xl font-bold text-gray-900">
            {BankAccountModel.formatBalance(summary.totalBalance)}
          </div>
        </div>
      </div>

      {/* Status Indicators */}
      <div className="flex flex-wrap gap-4 mb-6">
        {validRows > 0 && (
          <div className="flex items-center px-3 py-1 bg-green-100 text-green-700 rounded-full">
            <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            {validRows} valid records
          </div>
        )}
        
        {invalidRows > 0 && (
          <div className="flex items-center px-3 py-1 bg-red-100 text-red-700 rounded-full">
            <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            {invalidRows} invalid records
          </div>
        )}
        
        {chronologicalErrors > 0 && (
          <div className="flex items-center px-3 py-1 bg-yellow-100 text-yellow-700 rounded-full">
            <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            {chronologicalErrors} chronological errors
          </div>
        )}
      </div>

      {/* Validation Issues */}
      {validation.hasIssues && (
        <div className="mb-6">
          <h3 className="font-semibold text-gray-800 mb-3">Data Validation Issues</h3>
          <div className="space-y-2">
            {validation.issues.map((issue, index) => (
              <div key={index} className={`p-3 border rounded-lg ${getErrorSeverityColor(issue.severity)}`}>
                <div className="font-medium">{issue.account}</div>
                <div className="text-sm">{issue.message}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Errors Display */}
      {hasErrors && (
        <div className="mb-6">
          <h3 className="font-semibold text-red-800 mb-3">Import Errors</h3>
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 max-h-60 overflow-y-auto">
            {errors.map((error, index) => (
              <div key={index} className="mb-2 last:mb-0">
                <div className="font-medium text-red-700">
                  {error.account ? `Account: ${error.account}` : `Row ${error.row}`}
                </div>
                <div className="text-sm text-red-600">{error.error}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Grouped Data Preview */}
      {groupedData && Object.keys(groupedData).length > 0 && (
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-800">Data Preview (Grouped by Account)</h3>
            <button
              onClick={() => setShowDetails(!showDetails)}
              className="text-blue-600 hover:text-blue-700 text-sm"
            >
              {showDetails ? 'Hide Details' : 'Show Details'}
            </button>
          </div>
          
          <div className="space-y-4">
            {Object.entries(groupedData).map(([accountName, records]) => (
              <div key={accountName} className="border border-gray-200 rounded-lg">
                <div 
                  className="bg-gray-50 px-4 py-3 border-b border-gray-200 cursor-pointer"
                  onClick={() => setSelectedAccount(selectedAccount === accountName ? null : accountName)}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-gray-900">{accountName}</div>
                      <div className="text-sm text-gray-500">
                        {records.length} record{records.length !== 1 ? 's' : ''} • 
                        Balance progression: {BankAccountModel.formatBalance(records[0].amount)} → {BankAccountModel.formatBalance(records[records.length - 1].amount)}
                      </div>
                    </div>
                    <svg 
                      className={`w-5 h-5 transition-transform ${selectedAccount === accountName ? 'rotate-180' : ''}`} 
                      fill="none" stroke="currentColor" viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
                
                {(selectedAccount === accountName || showDetails) && (
                  <div className="p-4">
                    <div className="overflow-x-auto">
                      <table className="min-w-full text-sm">
                        <thead>
                          <tr className="bg-gray-100">
                            <th className="px-3 py-2 text-left font-medium text-gray-700">Date</th>
                            <th className="px-3 py-2 text-left font-medium text-gray-700">Balance</th>
                            <th className="px-3 py-2 text-left font-medium text-gray-700">Change</th>
                            <th className="px-3 py-2 text-left font-medium text-gray-700">Change %</th>
                          </tr>
                        </thead>
                        <tbody>
                          {records.map((record, index) => {
                            const prevBalance = index > 0 ? records[index - 1].amount : 0;
                            const change = index > 0 ? record.amount - prevBalance : record.amount;
                            const changePercent = index > 0 ? BankAccountModel.calculateChangePercentage(prevBalance, record.amount) : 0;
                            
                            return (
                              <tr key={index} className="border-b border-gray-100">
                                <td className="px-3 py-2">{formatDate(record.date)}</td>
                                <td className="px-3 py-2 font-medium">{BankAccountModel.formatBalance(record.amount)}</td>
                                <td className={`px-3 py-2 ${change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                  {change >= 0 ? '+' : ''}{BankAccountModel.formatBalance(change)}
                                </td>
                                <td className={`px-3 py-2 ${changePercent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                  {index > 0 ? `${changePercent >= 0 ? '+' : ''}${changePercent.toFixed(1)}%` : '-'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex justify-end space-x-4 pt-6 border-t border-gray-200">
        <button
          onClick={onBack}
          className="px-6 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
        >
          Back
        </button>
        
        <button
          onClick={handleImport}
          disabled={!canImport || isLoading}
          className={`px-6 py-2 rounded-md font-medium ${
            canImport && !isLoading
              ? 'bg-green-600 text-white hover:bg-green-700'
              : 'bg-gray-300 text-gray-500 cursor-not-allowed'
          }`}
        >
          {isLoading ? (
            <>
              <svg className="animate-spin -ml-1 mr-3 h-4 w-4 text-white inline" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Importing...
            </>
          ) : (
            `Import ${validRows} Record${validRows !== 1 ? 's' : ''}`
          )}
        </button>
      </div>
    </div>
  );
};

export default BankAccountImportPreview;
