/**
 * BulkImportPage Component - Bulk import interface for FD assets
 * Part of the View layer in MVC architecture
 */

import React, { useState, useRef } from 'react';
import ImportModel from '../../models/ImportModel.js';
import FileUpload from '../components/FileUpload.jsx';
import ImportPreview from '../components/ImportPreview.jsx';
import StatCard from '../components/StatCard.jsx';

const BulkImportPage = ({ onBack, onImportComplete }) => {
  const [currentStep, setCurrentStep] = useState('upload'); // 'upload', 'preview', 'importing', 'complete'
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Handle file selection
  const handleFileSelect = async (file) => {
    setError(null);
    setSelectedFile(file);
    
    // Validate file
    const validation = ImportModel.validateFile(file);
    if (!validation.isValid) {
      setError(validation.errors.join(', '));
      return;
    }

    // Auto-preview the file
    await handlePreview(file);
  };

  // Handle file preview
  const handlePreview = async (file = selectedFile) => {
    if (!file) return;

    setLoading(true);
    setError(null);

    try {
      const result = await ImportModel.previewImport(file);
      setPreviewData(result);
      setCurrentStep('preview');
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  // Handle import confirmation
  const handleImport = async () => {
    if (!selectedFile) return;

    setLoading(true);
    setError(null);
    setCurrentStep('importing');

    try {
      const result = await ImportModel.bulkImport(selectedFile);
      setImportResult(result);
      setCurrentStep('complete');
      
      // Notify parent component
      if (onImportComplete) {
        onImportComplete(result);
      }
    } catch (error) {
      setError(error.message);
      setCurrentStep('preview'); // Go back to preview on error
    } finally {
      setLoading(false);
    }
  };

  // Handle template download
  const handleDownloadTemplate = async () => {
    try {
      const blob = await ImportModel.downloadTemplate();
      ImportModel.downloadFile(blob, 'fd_import_template.csv');
    } catch (error) {
      setError('Failed to download template: ' + error.message);
    }
  };

  // Reset to start over
  const handleReset = () => {
    setCurrentStep('upload');
    setSelectedFile(null);
    setPreviewData(null);
    setImportResult(null);
    setError(null);
  };

  return (
    <div className="max-w-6xl mx-auto p-6">
      {/* Header */}
      <header className="mb-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button 
              onClick={onBack}
              className="btn btn-secondary flex items-center gap-2"
            >
              <i className="fas fa-arrow-left"></i>
              Back to Dashboard
            </button>
            <div>
              <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
                <i className="fas fa-upload text-blue-600"></i>
                Bulk Import Fixed Deposits
              </h1>
              <p className="text-gray-500 mt-1">
                Import multiple Fixed Deposit records from CSV or Excel files
              </p>
            </div>
          </div>
          <button 
            onClick={handleDownloadTemplate}
            className="btn btn-secondary flex items-center gap-2"
          >
            <i className="fas fa-download"></i>
            Download Template
          </button>
        </div>
      </header>

      {/* Progress Indicator */}
      <div className="mb-8">
        <div className="flex items-center justify-center">
          <div className="flex items-center">
            {/* Step 1: Upload */}
            <div className={`flex items-center gap-2 px-4 py-2 rounded-lg ${
              currentStep === 'upload' ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-500'
            }`}>
              <i className="fas fa-upload"></i>
              <span className="font-medium">Upload File</span>
            </div>
            
            <div className="w-8 h-0.5 bg-gray-300 mx-2"></div>
            
            {/* Step 2: Preview */}
            <div className={`flex items-center gap-2 px-4 py-2 rounded-lg ${
              currentStep === 'preview' ? 'bg-blue-100 text-blue-600' : 
              ['importing', 'complete'].includes(currentStep) ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-500'
            }`}>
              <i className="fas fa-eye"></i>
              <span className="font-medium">Preview</span>
            </div>
            
            <div className="w-8 h-0.5 bg-gray-300 mx-2"></div>
            
            {/* Step 3: Import */}
            <div className={`flex items-center gap-2 px-4 py-2 rounded-lg ${
              currentStep === 'importing' ? 'bg-blue-100 text-blue-600' : 
              currentStep === 'complete' ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-500'
            }`}>
              <i className="fas fa-check"></i>
              <span className="font-medium">Complete</span>
            </div>
          </div>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-center gap-2 text-red-600">
            <i className="fas fa-exclamation-triangle"></i>
            <span className="font-medium">Error</span>
          </div>
          <p className="text-red-700 mt-1">{error}</p>
        </div>
      )}

      {/* Main Content */}
      <main>
        {currentStep === 'upload' && (
          <FileUpload 
            onFileSelect={handleFileSelect}
            loading={loading}
            selectedFile={selectedFile}
          />
        )}

        {currentStep === 'preview' && previewData && (
          <ImportPreview 
            previewData={previewData}
            selectedFile={selectedFile}
            onImport={handleImport}
            onBack={() => setCurrentStep('upload')}
            loading={loading}
          />
        )}

        {currentStep === 'importing' && (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">Importing Fixed Deposits...</h3>
            <p className="text-gray-500">Please wait while we process your data.</p>
          </div>
        )}

        {currentStep === 'complete' && importResult && (
          <ImportComplete 
            importResult={importResult}
            onReset={handleReset}
            onBackToDashboard={onBack}
          />
        )}
      </main>

      {/* Help Section */}
      <aside className="mt-12 bg-blue-50 p-6 rounded-lg">
        <h3 className="text-lg font-semibold text-blue-900 mb-3">
          <i className="fas fa-info-circle mr-2"></i>
          Import Guidelines
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <h4 className="font-medium text-blue-800 mb-2">File Format</h4>
            <ul className="text-blue-700 space-y-1">
              <li>• CSV or Excel files (.csv, .xls, .xlsx)</li>
              <li>• Maximum file size: 10MB</li>
              <li>• First row should contain headers</li>
            </ul>
          </div>
          <div>
            <h4 className="font-medium text-blue-800 mb-2">Required Columns</h4>
            <ul className="text-blue-700 space-y-1">
              <li>• <strong>name</strong>: FD name/description</li>
              <li>• <strong>amount</strong>: Principal amount (INR)</li>
              <li>• <strong>interestRate</strong>: Annual rate (%)</li>
              <li>• <strong>maturityDate</strong>: YYYY-MM-DD format</li>
            </ul>
          </div>
          <div>
            <h4 className="font-medium text-blue-800 mb-2">Optional Columns</h4>
            <ul className="text-blue-700 space-y-1">
              <li>• <strong>status</strong>: Active or Closed</li>
              <li>• <strong>date</strong>: Investment date (YYYY-MM-DD)</li>
            </ul>
          </div>
          <div>
            <h4 className="font-medium text-blue-800 mb-2">Tips</h4>
            <ul className="text-blue-700 space-y-1">
              <li>• Download the template for proper format</li>
              <li>• Preview your data before importing</li>
              <li>• Fix any errors shown in preview</li>
            </ul>
          </div>
        </div>
      </aside>
    </div>
  );
};

// Import Complete Component
const ImportComplete = ({ importResult, onReset, onBackToDashboard }) => {
  const summary = ImportModel.generateImportSummary(importResult);

  return (
    <div className="text-center py-8">
      {/* Success Icon */}
      <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-6">
        <i className="fas fa-check-circle text-3xl text-green-600"></i>
      </div>

      <h2 className="text-2xl font-bold text-gray-900 mb-4">Import Complete!</h2>
      
      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8 max-w-3xl mx-auto">
        <StatCard title="Total Processed">
          <p className="text-3xl font-bold text-blue-600">{summary.totalRows}</p>
        </StatCard>
        
        <StatCard title="Successfully Imported">
          <p className="text-3xl font-bold text-green-600">{summary.successful}</p>
        </StatCard>
        
        <StatCard title="Failed">
          <p className="text-3xl font-bold text-red-600">{summary.failed}</p>
        </StatCard>
      </div>

      {/* Success Rate */}
      <div className="mb-8">
        <p className="text-lg text-gray-600">
          Success Rate: <span className="font-bold text-green-600">{summary.successRate}%</span>
        </p>
      </div>

      {/* Error Details */}
      {summary.hasErrors && importResult.results && (
        <div className="mb-8 max-w-4xl mx-auto">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Import Details</h3>
          
          {/* Parse Errors */}
          {importResult.results.parseErrors && importResult.results.parseErrors.length > 0 && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-left">
              <h4 className="font-medium text-red-800 mb-2">Parse Errors:</h4>
              <div className="space-y-2">
                {importResult.results.parseErrors.map((error, index) => (
                  <div key={index} className="text-sm text-red-700">
                    <span className="font-medium">Row {error.row}:</span> {error.error}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Processing Failures */}
          {importResult.results.failed && importResult.results.failed.length > 0 && (
            <div className="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg text-left">
              <h4 className="font-medium text-yellow-800 mb-2">Processing Failures:</h4>
              <div className="space-y-2">
                {importResult.results.failed.map((failure, index) => (
                  <div key={index} className="text-sm text-yellow-700">
                    <span className="font-medium">Row {failure.row}:</span> {failure.error}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-center gap-4">
        <button 
          onClick={onReset}
          className="btn btn-secondary flex items-center gap-2"
        >
          <i className="fas fa-upload"></i>
          Import More Files
        </button>
        <button 
          onClick={onBackToDashboard}
          className="btn btn-primary flex items-center gap-2"
        >
          <i className="fas fa-chart-line"></i>
          View Dashboard
        </button>
      </div>
    </div>
  );
};

export default BulkImportPage;
