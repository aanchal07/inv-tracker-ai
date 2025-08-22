/**
 * FileUpload Component - Drag & drop file upload interface
 * Part of the View layer in MVC architecture
 */

import React, { useState, useRef } from 'react';
import ImportModel from '../../models/ImportModel.js';

const FileUpload = ({ onFileSelect, loading, selectedFile }) => {
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  // Handle drag events
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  // Handle drop
  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  // Handle file input change
  const handleFileInputChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelect(e.target.files[0]);
    }
  };

  // Handle file selection
  const handleFileSelect = (file) => {
    if (onFileSelect) {
      onFileSelect(file);
    }
  };

  // Open file dialog
  const openFileDialog = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      {/* Upload Area */}
      <div 
        className={`
          relative border-2 border-dashed rounded-lg p-8 text-center transition-colors duration-200
          ${dragActive ? 'border-blue-400 bg-blue-50' : 'border-gray-300 bg-gray-50'}
          ${loading ? 'pointer-events-none opacity-60' : 'hover:border-blue-400 hover:bg-blue-50 cursor-pointer'}
        `}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={openFileDialog}
      >
        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xls,.xlsx"
          onChange={handleFileInputChange}
          className="hidden"
          disabled={loading}
        />

        {loading ? (
          // Loading state
          <div className="flex flex-col items-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
            <p className="text-lg font-medium text-gray-700">Processing file...</p>
            <p className="text-sm text-gray-500">Please wait while we analyze your data</p>
          </div>
        ) : selectedFile ? (
          // File selected state
          <div className="flex flex-col items-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
              <i className={`${ImportModel.getFileIcon(selectedFile.name)} text-2xl text-green-600`}></i>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">File Selected</h3>
            <p className="text-gray-600 mb-1">{selectedFile.name}</p>
            <p className="text-sm text-gray-500 mb-4">
              {ImportModel.formatFileSize(selectedFile.size)}
            </p>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                openFileDialog();
              }}
              className="btn btn-secondary text-sm"
            >
              Choose Different File
            </button>
          </div>
        ) : (
          // Default upload state
          <div className="flex flex-col items-center">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mb-4">
              <i className="fas fa-cloud-upload-alt text-2xl text-blue-600"></i>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Upload Your File
            </h3>
            <p className="text-gray-600 mb-4">
              Drag and drop your CSV or Excel file here, or click to browse
            </p>
            <button className="btn btn-primary flex items-center gap-2">
              <i className="fas fa-folder-open"></i>
              Browse Files
            </button>
          </div>
        )}

        {/* Drag overlay */}
        {dragActive && (
          <div className="absolute inset-0 bg-blue-400 bg-opacity-10 border-2 border-blue-400 border-dashed rounded-lg flex items-center justify-center">
            <div className="text-blue-600">
              <i className="fas fa-download text-3xl mb-2"></i>
              <p className="font-medium">Drop your file here</p>
            </div>
          </div>
        )}
      </div>

      {/* File requirements */}
      <div className="mt-6 text-center">
        <h4 className="font-medium text-gray-900 mb-3">Supported Formats</h4>
        <div className="flex items-center justify-center gap-6 text-sm text-gray-600">
          <div className="flex items-center gap-2">
            <i className="fas fa-file-csv text-green-600"></i>
            <span>CSV files (.csv)</span>
          </div>
          <div className="flex items-center gap-2">
            <i className="fas fa-file-excel text-green-600"></i>
            <span>Excel files (.xls, .xlsx)</span>
          </div>
        </div>
        <p className="text-xs text-gray-500 mt-2">
          Maximum file size: 10MB
        </p>
      </div>

      {/* Sample data preview */}
      <div className="mt-8 p-4 bg-gray-50 rounded-lg">
        <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
          <i className="fas fa-table text-blue-600"></i>
          Expected Data Format
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-gray-200 rounded">
            <thead className="bg-gray-100">
              <tr>
                <th className="px-3 py-2 text-left border-r border-gray-200">ID</th>
                <th className="px-3 py-2 text-left border-r border-gray-200">Start date</th>
                <th className="px-3 py-2 text-left border-r border-gray-200">Maturity Date</th>
                <th className="px-3 py-2 text-left border-r border-gray-200">ROI</th>
                <th className="px-3 py-2 text-left border-r border-gray-200">Maturity Amount</th>
                <th className="px-3 py-2 text-left border-r border-gray-200">Investment amount</th>
                <th className="px-3 py-2 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="bg-white">
              <tr className="border-t border-gray-200">
                <td className="px-3 py-2 border-r border-gray-200">FD001</td>
                <td className="px-3 py-2 border-r border-gray-200">2024-01-15</td>
                <td className="px-3 py-2 border-r border-gray-200">2026-12-31</td>
                <td className="px-3 py-2 border-r border-gray-200">7.5</td>
                <td className="px-3 py-2 border-r border-gray-200">575000</td>
                <td className="px-3 py-2 border-r border-gray-200">500000</td>
                <td className="px-3 py-2">Active</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-gray-500 mt-2">
          <strong>Required:</strong> ID, Start date, Maturity Date, ROI, Investment amount • 
          <strong>Optional:</strong> Maturity Amount, Status (Active/Closed)
        </p>
      </div>
    </div>
  );
};

export default FileUpload;
