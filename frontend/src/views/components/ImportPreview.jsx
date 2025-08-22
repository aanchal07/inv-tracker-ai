/**
 * ImportPreview Component - Preview import data before processing
 * Part of the View layer in MVC architecture
 */

import React, { useState } from 'react';
import ImportModel from '../../models/ImportModel.js';
import ConfigModel from '../../models/ConfigModel.js';

const ImportPreview = ({ previewData, selectedFile, onImport, onBack, loading }) => {
  const [showErrors, setShowErrors] = useState(false);
  const summary = ImportModel.generateImportSummary(previewData);

  const { data = [], errors = [] } = previewData;

  return (
    <div className="space-y-6">
      {/* File Info and Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* File Info */}
        <div className="bg-white p-4 rounded-lg shadow border-l-4 border-blue-500">
          <div className="flex items-center gap-3 mb-2">
            <i className={`${ImportModel.getFileIcon(selectedFile.name)} text-blue-600`}></i>
            <div className="min-w-0 flex-1">
              <p className="font-medium text-gray-900 truncate">{selectedFile.name}</p>
              <p className="text-sm text-gray-500">{ImportModel.formatFileSize(selectedFile.size)}</p>
            </div>
          </div>
        </div>

        {/* Total Rows */}
        <div className="bg-white p-4 rounded-lg shadow border-l-4 border-gray-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Rows</p>
              <p className="text-2xl font-bold text-gray-900">{summary.totalRows}</p>
            </div>
            <i className="fas fa-table text-gray-400 text-xl"></i>
          </div>
        </div>

        {/* Valid Rows */}
        <div className="bg-white p-4 rounded-lg shadow border-l-4 border-green-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Valid Rows</p>
              <p className="text-2xl font-bold text-green-600">{summary.validRows}</p>
            </div>
            <i className="fas fa-check-circle text-green-400 text-xl"></i>
          </div>
        </div>

        {/* Invalid Rows */}
        <div className="bg-white p-4 rounded-lg shadow border-l-4 border-red-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Invalid Rows</p>
              <p className="text-2xl font-bold text-red-600">{summary.invalidRows}</p>
            </div>
            <i className="fas fa-exclamation-triangle text-red-400 text-xl"></i>
          </div>
        </div>
      </div>

      {/* Success Rate */}
      <div className="bg-white p-4 rounded-lg shadow">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold text-gray-900">Import Readiness</h3>
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${
            summary.canProceed ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
          }`}>
            {summary.canProceed ? 'Ready to Import' : 'Needs Attention'}
          </span>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <div className="flex justify-between text-sm mb-1">
              <span>Success Rate</span>
              <span>{summary.successRate}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className={`h-2 rounded-full ${
                  parseFloat(summary.successRate) >= 80 ? 'bg-green-500' : 
                  parseFloat(summary.successRate) >= 50 ? 'bg-yellow-500' : 'bg-red-500'
                }`}
                style={{ width: `${summary.successRate}%` }}
              ></div>
            </div>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-gray-900">{summary.successRate}%</p>
          </div>
        </div>
      </div>

      {/* Error Summary */}
      {summary.hasErrors && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-semibold text-red-900 flex items-center gap-2">
              <i className="fas fa-exclamation-triangle"></i>
              Import Issues Found
            </h3>
            <button 
              onClick={() => setShowErrors(!showErrors)}
              className="text-red-600 hover:text-red-800 flex items-center gap-1"
            >
              {showErrors ? 'Hide' : 'Show'} Details
              <i className={`fas fa-chevron-${showErrors ? 'up' : 'down'}`}></i>
            </button>
          </div>
          
          {showErrors && (
            <div className="space-y-3">
              {errors.map((error, index) => (
                <div key={index} className="bg-white p-3 rounded border border-red-200">
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0">
                      <span className="inline-flex items-center justify-center w-6 h-6 bg-red-100 text-red-600 rounded-full text-xs font-medium">
                        {error.row}
                      </span>
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-red-900">Row {error.row}</p>
                      <p className="text-sm text-red-700">{error.error}</p>
                      {error.data && (
                        <div className="mt-2 text-xs text-gray-600">
                          <span className="font-medium">Data:</span> {JSON.stringify(error.data)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Preview Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="p-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <i className="fas fa-table text-blue-600"></i>
            Data Preview
            <span className="text-sm font-normal text-gray-500">
              ({data.length} {data.length === 1 ? 'record' : 'records'} will be imported)
            </span>
          </h3>
        </div>
        
        {data.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Row
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    ID
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Start Date
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Maturity Date
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    ROI (%)
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Investment Amount
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Maturity Amount
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {data.slice(0, 10).map((row, index) => (
                  <tr key={index} className="hover:bg-gray-50">
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                      {row.rowIndex}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">
                      {row.name}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                      {row.date ? new Date(row.date).toLocaleDateString() : 'Today'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                      {new Date(row.maturityDate).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                      {row.interestRate}%
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                      {ConfigModel.formatCurrency(row.amount, 'INR')}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                      {row.maturityAmount ? ConfigModel.formatCurrency(row.maturityAmount, 'INR') : '-'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        row.status === 'Active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                      }`}>
                        {row.status || 'Active'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            
            {data.length > 10 && (
              <div className="bg-gray-50 px-4 py-3 text-sm text-gray-500 text-center">
                Showing first 10 rows. {data.length - 10} more rows will be imported.
              </div>
            )}
          </div>
        ) : (
          <div className="p-8 text-center">
            <i className="fas fa-table text-gray-400 text-3xl mb-4"></i>
            <p className="text-gray-500">No valid data found in the file.</p>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-between pt-6">
        <button 
          onClick={onBack}
          className="btn btn-secondary flex items-center gap-2"
          disabled={loading}
        >
          <i className="fas fa-arrow-left"></i>
          Back
        </button>
        
        <div className="flex items-center gap-4">
          {summary.hasErrors && (
            <div className="text-sm text-red-600 flex items-center gap-2">
              <i className="fas fa-exclamation-triangle"></i>
              <span>
                {summary.invalidRows} {summary.invalidRows === 1 ? 'row has errors' : 'rows have errors'}
              </span>
            </div>
          )}
          
          <button 
            onClick={onImport}
            disabled={!summary.canProceed || loading}
            className={`btn flex items-center gap-2 ${
              summary.canProceed ? 'btn-primary' : 'btn-disabled'
            }`}
          >
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                Importing...
              </>
            ) : (
              <>
                <i className="fas fa-upload"></i>
                Import {summary.validRows} {summary.validRows === 1 ? 'Record' : 'Records'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ImportPreview;
