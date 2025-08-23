/**
 * StockFileUpload - File upload component for stock import
 * Part of the View layer in MVC architecture
 */

import React, { useRef, useState } from 'react';
import StockImportModel from '../../models/StockImportModel';

const StockFileUpload = ({ onFileSelect, onPreview, isLoading }) => {
  const fileInputRef = useRef(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);

  const handleFileSelect = (file) => {
    if (file && (file.type === 'text/csv' || file.name.endsWith('.csv') || 
                 file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
                 file.name.endsWith('.xlsx') || file.name.endsWith('.xls'))) {
      setSelectedFile(file);
      onFileSelect(file);
    } else {
      alert('Please select a CSV or Excel file (.csv, .xlsx, .xls)');
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      await StockImportModel.downloadTemplate();
    } catch (error) {
      alert(`Failed to download template: ${error.message}`);
    }
  };

  const handlePreview = () => {
    if (selectedFile) {
      onPreview(selectedFile);
    }
  };

  return (
    <div className="stock-file-upload">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Import Stock Updates</h2>
        <p className="text-gray-600">
          Upload a CSV or Excel file with your stock updates. Each row can contain updates for the same stock on different dates.
        </p>
      </div>

      {/* File Upload Area */}
      <div
        className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
          isDragOver
            ? 'border-blue-400 bg-blue-50'
            : selectedFile
            ? 'border-green-400 bg-green-50'
            : 'border-gray-300 hover:border-gray-400'
        }`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={handleClick}
        style={{ cursor: 'pointer' }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={handleFileInputChange}
          className="hidden"
        />

        <div className="space-y-4">
          {selectedFile ? (
            <>
              <div className="text-green-600">
                <i className="fas fa-check-circle text-4xl mb-2"></i>
                <h3 className="text-lg font-semibold">File Selected</h3>
                <p className="text-sm">{selectedFile.name}</p>
                <p className="text-xs text-gray-500">
                  {(selectedFile.size / 1024).toFixed(1)} KB
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="text-gray-400">
                <i className="fas fa-cloud-upload-alt text-4xl mb-2"></i>
                <h3 className="text-lg font-semibold text-gray-700">
                  Drop your file here or click to browse
                </h3>
                <p className="text-sm text-gray-500">
                  Supports CSV and Excel files (.csv, .xlsx, .xls)
                </p>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="mt-6 flex flex-col sm:flex-row gap-4">
        <button
          onClick={handleDownloadTemplate}
          className="flex items-center justify-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          <i className="fas fa-download mr-2"></i>
          Download Template
        </button>

        {selectedFile && (
          <button
            onClick={handlePreview}
            disabled={isLoading}
            className="flex items-center justify-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <>
                <i className="fas fa-spinner fa-spin mr-2"></i>
                Processing...
              </>
            ) : (
              <>
                <i className="fas fa-eye mr-2"></i>
                Preview Import
              </>
            )}
          </button>
        )}
      </div>

      {/* Format Information */}
      <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="text-sm font-semibold text-blue-900 mb-2">
          <i className="fas fa-info-circle mr-1"></i>
          Expected File Format
        </h4>
        <div className="text-sm text-blue-800 space-y-2">
          <p>Your file should contain the following columns:</p>
          <div className="bg-white rounded border p-3 font-mono text-xs">
            <div className="grid grid-cols-5 gap-2 font-semibold border-b pb-1 mb-1">
              <span>Stock</span>
              <span>Units</span>
              <span>Date</span>
              <span>Stock_Price_USD</span>
              <span>USD_to_INR</span>
            </div>
            <div className="grid grid-cols-5 gap-2 text-gray-600">
              <span>AAPL</span>
              <span>10</span>
              <span>2024-01-15</span>
              <span>150.00</span>
              <span>83.50</span>
            </div>
            <div className="grid grid-cols-5 gap-2 text-gray-600">
              <span>AAPL</span>
              <span>15</span>
              <span>2024-02-01</span>
              <span>155.00</span>
              <span>83.20</span>
            </div>
          </div>
          <div className="text-xs text-blue-700 space-y-1">
            <p>• <strong>Stock:</strong> Ticker symbol (e.g., AAPL, GOOGL)</p>
            <p>• <strong>Units:</strong> Number of shares/units</p>
            <p>• <strong>Date:</strong> Update date in YYYY-MM-DD format</p>
            <p>• <strong>Stock_Price_USD:</strong> Price per share in USD</p>
            <p>• <strong>USD_to_INR:</strong> Exchange rate from USD to INR</p>
            <p className="text-red-600 font-medium">
              ⚠️ <strong>Important:</strong> Dates must be in chronological order for each stock and newer than existing records
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StockFileUpload;
