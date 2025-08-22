/**
 * BankAccountFileUpload - File upload component for bank account import
 * Part of the View layer in MVC architecture
 */

import React, { useRef, useState } from 'react';
import BankAccountModel from '../../models/BankAccountModel';

const BankAccountFileUpload = ({ onFileSelect, onPreview, isLoading }) => {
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
      await BankAccountModel.downloadTemplate();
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
    <div className="bank-account-file-upload">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-2">
          Import Bank Account Data
        </h2>
        <p className="text-gray-600">
          Upload CSV or Excel files containing bank account balance updates. Multiple entries per account are supported.
        </p>
      </div>

      {/* Upload Area */}
      <div
        className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors duration-200 cursor-pointer ${
          isDragOver
            ? 'border-blue-400 bg-blue-50'
            : 'border-gray-300 hover:border-gray-400'
        }`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={handleClick}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={handleFileInputChange}
          className="hidden"
        />
        
        <div className="space-y-4">
          <div className="text-gray-400">
            <svg className="mx-auto h-12 w-12" stroke="currentColor" fill="none" viewBox="0 0 48 48">
              <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          
          <div>
            <p className="text-lg text-gray-600">
              {selectedFile ? (
                <span className="text-green-600 font-medium">
                  📄 {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                </span>
              ) : (
                <>
                  <span className="font-medium text-blue-600">Click to upload</span> or drag and drop
                </>
              )}
            </p>
            <p className="text-sm text-gray-500">
              CSV, XLSX, or XLS files up to 10MB
            </p>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="mt-6 flex flex-wrap gap-4">
        <button
          onClick={handleDownloadTemplate}
          className="flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm bg-white text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          Download Template
        </button>
        
        {selectedFile && (
          <button
            onClick={handlePreview}
            disabled={isLoading}
            className="flex items-center px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <>
                <svg className="animate-spin -ml-1 mr-3 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Processing...
              </>
            ) : (
              <>
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
                Preview Data
              </>
            )}
          </button>
        )}
      </div>

      {/* Expected Format Information */}
      <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-6">
        <h3 className="font-semibold text-blue-800 mb-3">Expected Data Format</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="bg-blue-100">
                <th className="px-3 py-2 text-left font-medium text-blue-800">Column</th>
                <th className="px-3 py-2 text-left font-medium text-blue-800">Description</th>
                <th className="px-3 py-2 text-left font-medium text-blue-800">Example</th>
                <th className="px-3 py-2 text-left font-medium text-blue-800">Required</th>
              </tr>
            </thead>
            <tbody className="text-blue-700">
              <tr className="border-b border-blue-200">
                <td className="px-3 py-2 font-medium">Account Name</td>
                <td className="px-3 py-2">Name of the bank account</td>
                <td className="px-3 py-2">HDFC-Savings-001</td>
                <td className="px-3 py-2">✅ Required</td>
              </tr>
              <tr className="border-b border-blue-200">
                <td className="px-3 py-2 font-medium">Balance</td>
                <td className="px-3 py-2">Account balance on the date</td>
                <td className="px-3 py-2">50000 or ₹50,000</td>
                <td className="px-3 py-2">✅ Required</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-medium">Date</td>
                <td className="px-3 py-2">Date of the balance</td>
                <td className="px-3 py-2">2023-06-01 or Jun 1, 2023</td>
                <td className="px-3 py-2">✅ Required</td>
              </tr>
            </tbody>
          </table>
        </div>
        
        <div className="mt-4 space-y-2 text-sm text-blue-700">
          <p><strong>Important:</strong></p>
          <ul className="list-disc list-inside space-y-1 ml-4">
            <li>Multiple rows per account are supported</li>
            <li>Updates must be in chronological order</li>
            <li>No duplicate dates per account</li>
            <li>Balance cannot be negative</li>
            <li>Supports Google Sheets format (₹ symbols, commas)</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default BankAccountFileUpload;
