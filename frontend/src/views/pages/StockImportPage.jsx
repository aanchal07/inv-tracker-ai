/**
 * StockImportPage - Main page for stock import functionality
 * Part of the View layer in MVC architecture
 */

import React, { useState } from 'react';
import StockImportModel from '../../models/StockImportModel';
import StockFileUpload from '../components/StockFileUpload';
import StockImportPreview from '../components/StockImportPreview';

const StockImportPage = ({ onNavigateBack, onImportComplete }) => {
  const [currentStep, setCurrentStep] = useState('upload'); // 'upload', 'preview', 'success'
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleFileSelect = async (file) => {
    setSelectedFile(file);
    setError(null);
    
    // Auto-preview the file like other import features
    await handlePreview(file);
  };

  const handlePreview = async (file = selectedFile) => {
    if (!file) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      const result = await StockImportModel.previewImport(file);
      setPreviewData(result);
      setCurrentStep('preview');
    } catch (error) {
      setError(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleImport = async () => {
    if (!selectedFile) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      const result = await StockImportModel.bulkImport(selectedFile);
      setImportResult(result);
      setCurrentStep('success');
      
      // Notify parent component
      if (onImportComplete) {
        onImportComplete(result);
      }
    } catch (error) {
      setError(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleBackToUpload = () => {
    setCurrentStep('upload');
    setPreviewData(null);
    setError(null);
  };

  const handleStartNewImport = () => {
    setCurrentStep('upload');
    setSelectedFile(null);
    setPreviewData(null);
    setImportResult(null);
    setError(null);
  };

  const renderSuccessPage = () => {
    if (!importResult) return null;

    return (
      <div className="text-center py-8">
        <div className="mb-6">
          <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100 mb-4">
            <i className="fas fa-check text-green-600 text-2xl"></i>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Import Successful!</h2>
          <p className="text-gray-600">
            Your stock updates have been imported successfully.
          </p>
        </div>

        {/* Import Results Summary */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Import Summary</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">
                {importResult.stocksCreated || 0}
              </div>
              <div className="text-sm text-blue-800">New Stocks Created</div>
            </div>
            
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <div className="text-2xl font-bold text-green-600">
                {importResult.stocksUpdated || 0}
              </div>
              <div className="text-sm text-green-800">Stocks Updated</div>
            </div>
            
            <div className="text-center p-4 bg-purple-50 rounded-lg">
              <div className="text-2xl font-bold text-purple-600">
                {importResult.transactionsCreated || 0}
              </div>
              <div className="text-sm text-purple-800">Transactions Created</div>
            </div>
          </div>

          {importResult.totalRowsProcessed && (
            <p className="text-sm text-gray-600">
              Processed {importResult.totalRowsProcessed} rows from your import file.
            </p>
          )}
        </div>

        {/* Import Errors (if any) */}
        {importResult.errors && importResult.errors.length > 0 && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
            <h4 className="text-sm font-semibold text-yellow-900 mb-2">
              <i className="fas fa-exclamation-triangle mr-1"></i>
              Some Issues Occurred
            </h4>
            <div className="text-sm text-yellow-800 space-y-1">
              {importResult.errors.map((error, index) => (
                <p key={index}>
                  {error.ticker && `${error.ticker}: `}
                  {error.error || error.message}
                </p>
              ))}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <button
            onClick={onNavigateBack}
            className="flex items-center justify-center px-6 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            <i className="fas fa-arrow-left mr-2"></i>
            Back to Dashboard
          </button>
          
          <button
            onClick={handleStartNewImport}
            className="flex items-center justify-center px-6 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            <i className="fas fa-plus mr-2"></i>
            Import More Stocks
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="stock-import-page">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 mb-6">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-4">
            <button
              onClick={onNavigateBack}
              className="p-2 hover:bg-gray-100 rounded-md transition-colors"
              title="Back to Dashboard"
            >
              <i className="fas fa-arrow-left text-gray-600"></i>
            </button>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Stock Import</h1>
              <p className="text-sm text-gray-600">
                Import bulk stock updates with chronological validation
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Progress Steps */}
      <div className="mb-8">
        <div className="flex items-center justify-center">
          <div className="flex items-center space-x-4">
            {/* Step 1: Upload */}
            <div className="flex items-center">
              <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium ${
                currentStep === 'upload' 
                  ? 'bg-blue-600 text-white' 
                  : currentStep === 'preview' || currentStep === 'success'
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-300 text-gray-600'
              }`}>
                {currentStep === 'preview' || currentStep === 'success' ? (
                  <i className="fas fa-check text-xs"></i>
                ) : (
                  '1'
                )}
              </div>
              <span className={`ml-2 text-sm font-medium ${
                currentStep === 'upload' ? 'text-blue-600' : 'text-gray-500'
              }`}>
                Upload
              </span>
            </div>

            {/* Connector */}
            <div className={`w-8 h-0.5 ${
              currentStep === 'preview' || currentStep === 'success' 
                ? 'bg-green-600' 
                : 'bg-gray-300'
            }`}></div>

            {/* Step 2: Preview */}
            <div className="flex items-center">
              <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium ${
                currentStep === 'preview' 
                  ? 'bg-blue-600 text-white' 
                  : currentStep === 'success'
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-300 text-gray-600'
              }`}>
                {currentStep === 'success' ? (
                  <i className="fas fa-check text-xs"></i>
                ) : (
                  '2'
                )}
              </div>
              <span className={`ml-2 text-sm font-medium ${
                currentStep === 'preview' ? 'text-blue-600' : 'text-gray-500'
              }`}>
                Preview
              </span>
            </div>

            {/* Connector */}
            <div className={`w-8 h-0.5 ${
              currentStep === 'success' ? 'bg-green-600' : 'bg-gray-300'
            }`}></div>

            {/* Step 3: Complete */}
            <div className="flex items-center">
              <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium ${
                currentStep === 'success' 
                  ? 'bg-green-600 text-white' 
                  : 'bg-gray-300 text-gray-600'
              }`}>
                {currentStep === 'success' ? (
                  <i className="fas fa-check text-xs"></i>
                ) : (
                  '3'
                )}
              </div>
              <span className={`ml-2 text-sm font-medium ${
                currentStep === 'success' ? 'text-green-600' : 'text-gray-500'
              }`}>
                Complete
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <i className="fas fa-exclamation-circle text-red-500"></i>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">Import Error</h3>
              <p className="mt-1 text-sm text-red-700">{error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Content based on current step */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        {currentStep === 'upload' && (
          <StockFileUpload
            onFileSelect={handleFileSelect}
            onPreview={handlePreview}
            isLoading={isLoading}
          />
        )}

        {currentStep === 'preview' && (
          <StockImportPreview
            previewData={previewData}
            onImport={handleImport}
            onBack={handleBackToUpload}
            isLoading={isLoading}
          />
        )}

        {currentStep === 'success' && renderSuccessPage()}
      </div>
    </div>
  );
};

export default StockImportPage;
