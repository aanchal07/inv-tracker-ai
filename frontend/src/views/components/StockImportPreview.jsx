/**
 * StockImportPreview - Preview component for stock import
 * Part of the View layer in MVC architecture
 */

import React, { useState } from 'react';
import StockImportModel from '../../models/StockImportModel';

const StockImportPreview = ({ previewData, onImport, onBack, isLoading }) => {
  const [showDetails, setShowDetails] = useState(false);
  const [selectedStock, setSelectedStock] = useState(null);

  if (!previewData) return null;

  const { data, groupedData, errors, totalRows, validRows, invalidRows, chronologicalErrors } = previewData;
  
  // Get summary statistics
  const summary = StockImportModel.getImportSummary(data);
  const validation = StockImportModel.validateImportData(data);
  
  const hasChronologicalErrors = chronologicalErrors > 0;
  const hasBlockingErrors = errors.some(e => 
    e.type === 'chronological_violation' || 
    e.type === 'validation_error' || 
    e.type === 'database_error'
  );
  const canImport = StockImportModel.canProceedWithImport(errors, validRows);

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
    return StockImportModel.getErrorSeverityClass(severity);
  };

  const renderStockGroup = (ticker, records) => {
    const totalValue = records.reduce((sum, record) => sum + record.totalValueINR, 0);
    const totalUnits = records.reduce((sum, record) => sum + record.units, 0);
    
    return (
      <div key={ticker} className="border border-gray-200 rounded-lg p-4 mb-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h4 className="text-lg font-semibold text-gray-900">{ticker}</h4>
            <p className="text-sm text-gray-600">
              {records.length} update{records.length !== 1 ? 's' : ''} • 
              Total: {totalUnits} units • 
              Value: {StockImportModel.formatValue(totalValue)}
            </p>
          </div>
          <button
            onClick={() => setSelectedStock(selectedStock === ticker ? null : ticker)}
            className="text-blue-600 hover:text-blue-800 text-sm font-medium"
          >
            {selectedStock === ticker ? 'Hide Details' : 'Show Details'}
          </button>
        </div>

        {selectedStock === ticker && (
          <div className="bg-gray-50 rounded-lg p-3">
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-2 px-3 font-medium text-gray-700">Date</th>
                    <th className="text-right py-2 px-3 font-medium text-gray-700">Units</th>
                    <th className="text-right py-2 px-3 font-medium text-gray-700">Price (USD)</th>
                    <th className="text-right py-2 px-3 font-medium text-gray-700">Exchange Rate</th>
                    <th className="text-right py-2 px-3 font-medium text-gray-700">Value (INR)</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((record, index) => (
                    <tr key={index} className="border-b border-gray-100">
                      <td className="py-2 px-3">{formatDate(record.dateString)}</td>
                      <td className="py-2 px-3 text-right font-mono">{record.units}</td>
                      <td className="py-2 px-3 text-right font-mono">
                        {StockImportModel.formatUSDPrice(record.stockPriceUSD)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono">{record.usdToINRRate}</td>
                      <td className="py-2 px-3 text-right font-mono font-medium">
                        {StockImportModel.formatValue(record.totalValueINR)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="stock-import-preview">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Import Preview</h2>
        <p className="text-gray-600">
          Review your stock data before importing. Check for any errors or warnings below.
        </p>
      </div>

      {/* Import Status */}
      <div className="mb-6">
        <div className={`rounded-lg p-4 ${
          hasBlockingErrors 
            ? 'bg-red-50 border border-red-200' 
            : canImport 
              ? 'bg-green-50 border border-green-200'
              : 'bg-yellow-50 border border-yellow-200'
        }`}>
          <div className="flex items-center">
            <div className="flex-shrink-0">
              {hasBlockingErrors ? (
                <i className="fas fa-exclamation-triangle text-red-500 text-xl"></i>
              ) : canImport ? (
                <i className="fas fa-check-circle text-green-500 text-xl"></i>
              ) : (
                <i className="fas fa-exclamation-circle text-yellow-500 text-xl"></i>
              )}
            </div>
            <div className="ml-3">
              <h3 className={`text-sm font-medium ${
                hasBlockingErrors ? 'text-red-800' : canImport ? 'text-green-800' : 'text-yellow-800'
              }`}>
                {hasBlockingErrors 
                  ? 'Import Blocked - Please Fix Errors'
                  : canImport 
                    ? 'Ready to Import'
                    : 'Import Available with Warnings'
                }
              </h3>
              <div className={`mt-1 text-sm ${
                hasBlockingErrors ? 'text-red-700' : canImport ? 'text-green-700' : 'text-yellow-700'
              }`}>
                {hasChronologicalErrors > 0 && (
                  <p>{chronologicalErrors} chronological error{chronologicalErrors !== 1 ? 's' : ''} found</p>
                )}
                {!hasBlockingErrors && validation.hasIssues && (
                  <p>{validation.issues.length} warning{validation.issues.length !== 1 ? 's' : ''} detected</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Summary Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="text-2xl font-bold text-blue-600">{totalRows}</div>
          <div className="text-sm text-gray-600">Total Rows</div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="text-2xl font-bold text-green-600">{validRows}</div>
          <div className="text-sm text-gray-600">Valid Rows</div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="text-2xl font-bold text-purple-600">{summary.uniqueStocks}</div>
          <div className="text-sm text-gray-600">Unique Stocks</div>
        </div>
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="text-2xl font-bold text-indigo-600">
            {StockImportModel.formatValue(summary.totalValue)}
          </div>
          <div className="text-sm text-gray-600">Total Value</div>
        </div>
      </div>

      {/* Date Range */}
      {summary.dateRange && (
        <div className="mb-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h4 className="text-sm font-semibold text-blue-900 mb-1">Date Range</h4>
          <p className="text-sm text-blue-800">
            From {formatDate(summary.dateRange.start)} to {formatDate(summary.dateRange.end)}
          </p>
        </div>
      )}

      {/* Errors and Warnings */}
      {errors.length > 0 && (
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-3">
            Issues Found ({errors.length})
          </h3>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {errors.map((error, index) => (
              <div
                key={index}
                className={`p-3 rounded-lg border text-sm ${getErrorSeverityColor(error.severity || 'error')}`}
              >
                <div className="flex items-start">
                  <div className="flex-shrink-0 mr-2">
                    {error.type === 'chronological_violation' ? (
                      <i className="fas fa-clock text-red-500"></i>
                    ) : error.severity === 'warning' ? (
                      <i className="fas fa-exclamation-triangle text-yellow-500"></i>
                    ) : error.severity === 'info' ? (
                      <i className="fas fa-info-circle text-blue-500"></i>
                    ) : (
                      <i className="fas fa-exclamation-circle text-red-500"></i>
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium">
                      {error.ticker && `${error.ticker}: `}
                      {error.error || error.message}
                    </p>
                    {error.row && (
                      <p className="text-xs mt-1 opacity-75">Row {error.row}</p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Validation Issues */}
      {validation.hasIssues && (
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-3">
            Additional Warnings ({validation.issues.length})
          </h3>
          <div className="space-y-2">
            {validation.issues.map((issue, index) => (
              <div
                key={index}
                className={`p-3 rounded-lg border text-sm ${getErrorSeverityColor(issue.severity)}`}
              >
                <div className="flex items-start">
                  <div className="flex-shrink-0 mr-2">
                    <i className={`fas ${
                      issue.severity === 'warning' ? 'fa-exclamation-triangle text-yellow-500' : 'fa-info-circle text-blue-500'
                    }`}></i>
                  </div>
                  <div className="flex-1">
                    <p>{issue.message}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stock Groups Preview */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">
            Stock Updates by Ticker ({Object.keys(groupedData).length})
          </h3>
          <button
            onClick={() => setShowDetails(!showDetails)}
            className="text-blue-600 hover:text-blue-800 text-sm font-medium"
          >
            {showDetails ? 'Hide All Details' : 'Show All Details'}
          </button>
        </div>

        <div className="space-y-4">
          {Object.entries(groupedData).map(([ticker, records]) => 
            renderStockGroup(ticker, records)
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-4 pt-6 border-t border-gray-200">
        <button
          onClick={onBack}
          className="flex items-center justify-center px-6 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          <i className="fas fa-arrow-left mr-2"></i>
          Back to Upload
        </button>

        <button
          onClick={handleImport}
          disabled={!canImport || isLoading}
          className={`flex items-center justify-center px-6 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 ${
            canImport && !isLoading
              ? 'btn btn-primary'
              : 'bg-gray-400 text-white border border-transparent rounded-md shadow-sm cursor-not-allowed'
          }`}
        >
          {isLoading ? (
            <>
              <i className="fas fa-spinner fa-spin mr-2"></i>
              Importing...
            </>
          ) : (
            <>
              <i className="fas fa-upload mr-2"></i>
              Import {validRows} Stock Update{validRows !== 1 ? 's' : ''}
            </>
          )}
        </button>
      </div>

      {!canImport && (
        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-700">
            <i className="fas fa-exclamation-triangle mr-1"></i>
            Please fix all errors before proceeding with the import.
          </p>
        </div>
      )}
    </div>
  );
};

export default StockImportPreview;
