/**
 * ClearDataModal Component - 3-step confirmation for clearing all data
 * Part of the View layer in MVC architecture
 */

import React, { useState } from 'react';
import ImportModel from '../../models/ImportModel.js';

const ClearDataModal = ({ isOpen, onClose, onDataCleared }) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Reset modal state when opened/closed
  React.useEffect(() => {
    if (isOpen) {
      setCurrentStep(1);
      setLoading(false);
      setError(null);
    }
  }, [isOpen]);

  const handleClearData = async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await ImportModel.clearAllData();
      console.log('Data cleared successfully:', result);
      
      if (onDataCleared) {
        onDataCleared(result);
      }
      
      onClose();
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleNextStep = () => {
    setCurrentStep(prev => prev + 1);
  };

  const handlePreviousStep = () => {
    setCurrentStep(prev => prev - 1);
  };

  const handleCancel = () => {
    setCurrentStep(1);
    onClose();
  };

  if (!isOpen) return null;

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="text-center">
            <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-6">
              <i className="fas fa-exclamation-triangle text-2xl text-red-600"></i>
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-4">Clear All Data</h3>
            <p className="text-gray-600 mb-6">
              This action will permanently delete <strong>ALL</strong> your assets, transactions, and portfolio data.
            </p>
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
              <h4 className="font-medium text-red-800 mb-2">What will be deleted:</h4>
              <ul className="text-sm text-red-700 space-y-1">
                <li>• All Fixed Deposits, Stocks, Mutual Funds, and Bank accounts</li>
                <li>• All transaction history</li>
                <li>• Portfolio performance data</li>
                <li>• Application settings (will be reset to defaults)</li>
              </ul>
            </div>
            <p className="text-sm text-gray-500 mb-6">
              <strong>This action cannot be undone.</strong> Please make sure you have backed up any important data.
            </p>
            <div className="flex justify-center gap-3">
              <button
                onClick={handleCancel}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={handleNextStep}
                className="btn btn-danger"
              >
                I Understand - Continue
              </button>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="text-center">
            <div className="mx-auto w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mb-6">
              <i className="fas fa-shield-alt text-2xl text-orange-600"></i>
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-4">Second Confirmation</h3>
            <p className="text-gray-600 mb-6">
              You are about to permanently delete all your investment data.
            </p>
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 mb-6">
              <h4 className="font-medium text-orange-800 mb-2">Final Warning:</h4>
              <ul className="text-sm text-orange-700 space-y-1">
                <li>• This will reset your portfolio to zero</li>
                <li>• All historical data will be lost</li>
                <li>• You will need to re-enter all your investments</li>
                <li>• No recovery is possible after this step</li>
              </ul>
            </div>
            <p className="text-sm text-gray-500 mb-6">
              Are you absolutely sure you want to proceed?
            </p>
            <div className="flex justify-center gap-3">
              <button
                onClick={handlePreviousStep}
                className="btn btn-secondary"
              >
                Go Back
              </button>
              <button
                onClick={handleNextStep}
                className="btn btn-danger"
              >
                Yes, I'm Sure
              </button>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="text-center">
            <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-6">
              <i className="fas fa-trash-alt text-2xl text-red-600"></i>
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-4">Final Confirmation</h3>
            <p className="text-gray-600 mb-6">
              This is your last chance to cancel. After clicking "Clear All Data", 
              all your investment information will be permanently deleted.
            </p>
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
              <h4 className="font-medium text-red-800 mb-2">Type "DELETE" to confirm:</h4>
              <input
                type="text"
                id="deleteConfirmation"
                placeholder="Type DELETE here"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                onChange={(e) => {
                  const confirmButton = document.getElementById('confirmDeleteButton');
                  if (confirmButton) {
                    confirmButton.disabled = e.target.value !== 'DELETE';
                  }
                }}
              />
            </div>
            <p className="text-sm text-gray-500 mb-6">
              <strong>This action is irreversible.</strong>
            </p>
            <div className="flex justify-center gap-3">
              <button
                onClick={handlePreviousStep}
                className="btn btn-secondary"
              >
                Go Back
              </button>
              <button
                id="confirmDeleteButton"
                onClick={handleClearData}
                disabled={true}
                className="btn btn-danger disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Clearing Data...
                  </>
                ) : (
                  'Clear All Data'
                )}
              </button>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">
            Clear All Data - Step {currentStep} of 3
          </h2>
          <button
            onClick={handleCancel}
            className="text-gray-400 hover:text-gray-600"
          >
            <i className="fas fa-times text-xl"></i>
          </button>
        </div>

        {/* Progress Bar */}
        <div className="px-6 py-4 bg-gray-50">
          <div className="flex items-center justify-between text-sm text-gray-600 mb-2">
            <span>Progress</span>
            <span>{Math.round((currentStep / 3) * 100)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className="bg-red-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${(currentStep / 3) * 100}%` }}
            ></div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          {error && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-center gap-2 text-red-600">
                <i className="fas fa-exclamation-triangle"></i>
                <span className="font-medium">Error</span>
              </div>
              <p className="text-red-700 mt-1">{error}</p>
            </div>
          )}

          {renderStepContent()}
        </div>
      </div>
    </div>
  );
};

export default ClearDataModal;
