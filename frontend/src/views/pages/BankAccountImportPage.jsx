/**
 * BankAccountImportPage - Main page for bank account import functionality
 * Part of the View layer in MVC architecture
 */

import React, { useState } from 'react';
import BankAccountModel from '../../models/BankAccountModel';
import BankAccountFileUpload from '../components/BankAccountFileUpload';
import BankAccountImportPreview from '../components/BankAccountImportPreview';

const BankAccountImportPage = ({ onNavigateBack, onImportComplete }) => {
  const [currentStep, setCurrentStep] = useState('upload'); // 'upload', 'preview', 'success'
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleFileSelect = async (file) => {
    setSelectedFile(file);
    setError(null);
    
    // Auto-preview the file like FD import
    await handlePreview(file);
  };

  const handlePreview = async (file = selectedFile) => {
    if (!file) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      const result = await BankAccountModel.previewImport(file);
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
      const result = await BankAccountModel.bulkImport(selectedFile);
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

  const renderStepIndicator = () => {
    const steps = [
      { key: 'upload', label: 'Upload File', icon: '📁' },
      { key: 'preview', label: 'Preview Data', icon: '👁️' },
      { key: 'success', label: 'Import Complete', icon: '✅' }
    ];

    return (
      <div className="flex items-center justify-center mb-8">
        {steps.map((step, index) => (
          <React.Fragment key={step.key}>
            <div className={`flex items-center space-x-2 px-4 py-2 rounded-lg ${
              currentStep === step.key 
                ? 'bg-blue-100 text-blue-700' 
                : index < steps.findIndex(s => s.key === currentStep)
                ? 'bg-green-100 text-green-700'
                : 'bg-gray-100 text-gray-500'
            }`}>
              <span className="text-lg">{step.icon}</span>
              <span className="font-medium">{step.label}</span>
            </div>
            {index < steps.length - 1 && (
              <div className={`mx-4 h-0.5 w-8 ${
                index < steps.findIndex(s => s.key === currentStep)
                  ? 'bg-green-300'
                  : 'bg-gray-300'
              }`} />
            )}
          </React.Fragment>
        ))}
      </div>
    );
  };

  const renderSuccessPage = () => (
    <div className="text-center">
      <div className="mb-6">
        <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
          <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-gray-800 mb-2">Import Completed Successfully!</h2>
        <p className="text-gray-600">Your bank account data has been imported successfully.</p>
      </div>

      {importResult && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-6 mb-6 text-left">
          <h3 className="font-semibold text-green-800 mb-4">Import Summary</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <div>
              <div className="text-sm text-green-600">Total Rows</div>
              <div className="text-xl font-bold text-green-800">{importResult.summary.totalRows}</div>
            </div>
            <div>
              <div className="text-sm text-green-600">Accounts Processed</div>
              <div className="text-xl font-bold text-green-800">{importResult.summary.accountsProcessed}</div>
            </div>
            <div>
              <div className="text-sm text-green-600">Accounts Created</div>
              <div className="text-xl font-bold text-green-800">{importResult.summary.accountsCreated}</div>
            </div>
            <div>
              <div className="text-sm text-green-600">Transactions Created</div>
              <div className="text-xl font-bold text-green-800">{importResult.summary.transactionsCreated}</div>
            </div>
          </div>

          {importResult.results.successful.length > 0 && (
            <div>
              <h4 className="font-medium text-green-800 mb-2">Successfully Imported Accounts:</h4>
              <div className="space-y-2">
                {importResult.results.successful.map((account, index) => (
                  <div key={index} className="bg-white border border-green-200 rounded p-3">
                    <div className="font-medium">{account.accountName}</div>
                    <div className="text-sm text-gray-600">
                      {account.recordsProcessed} records • Latest balance: {BankAccountModel.formatBalance(account.latestBalance)}
                      {account.isNewAccount && <span className="ml-2 px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded">New Account</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {importResult.results.failed.length > 0 && (
            <div className="mt-4">
              <h4 className="font-medium text-red-800 mb-2">Failed Imports:</h4>
              <div className="space-y-2">
                {importResult.results.failed.map((failure, index) => (
                  <div key={index} className="bg-red-50 border border-red-200 rounded p-3">
                    <div className="font-medium text-red-800">{failure.accountName}</div>
                    <div className="text-sm text-red-600">{failure.error}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex justify-center space-x-4">
        <button
          onClick={handleStartNewImport}
          className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          Import More Data
        </button>
        <button
          onClick={onNavigateBack}
          className="px-6 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
        >
          Back to Dashboard
        </button>
      </div>
    </div>
  );

  return (
    <div className="bank-account-import-page max-w-6xl mx-auto p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">Bank Account Import</h1>
          <p className="text-gray-600">Import bank account balance data from CSV or Excel files</p>
        </div>
        <button
          onClick={onNavigateBack}
          className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50"
        >
          ← Back to Dashboard
        </button>
      </div>

      {/* Step Indicator */}
      {renderStepIndicator()}

      {/* Error Display */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-center">
            <svg className="w-5 h-5 text-red-400 mr-2" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <div>
              <div className="font-medium text-red-800">Import Error</div>
              <div className="text-red-700">{error}</div>
            </div>
          </div>
        </div>
      )}

      {/* Content based on current step */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        {currentStep === 'upload' && (
          <BankAccountFileUpload
            onFileSelect={handleFileSelect}
            onPreview={handlePreview}
            isLoading={isLoading}
          />
        )}

        {currentStep === 'preview' && (
          <BankAccountImportPreview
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

export default BankAccountImportPage;
