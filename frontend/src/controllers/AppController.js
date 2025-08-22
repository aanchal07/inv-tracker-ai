/**
 * App Controller - Main application state and coordination
 * Part of the Controller layer in MVC architecture
 */

import { useState, useEffect } from 'react';
import AssetModel from '../models/AssetModel.js';
import ConfigModel from '../models/ConfigModel.js';

class AppController {
  constructor() {
    this.state = {
      // Data state
      summary: {
        totalValue: 0,
        totalAssets: 0,
        bestPerformer: { name: 'N/A' },
        assets: [],
        transactions: [],
        distribution: []
      },
      config: { currency: 'USD' },
      
      // UI state
      loading: true,
      error: null,
      
      // Modal states
      isAssetModalOpen: false,
      isTxModalOpen: false,
      isSettingsModalOpen: false,
      isConfirmModalOpen: false,
      
      // Modal data
      editableAsset: null,
      transactionAssetId: null,
      confirmAction: null,
      confirmMessage: null,
      
      // Chart and page state
      activeChartAssetId: null,
      selectedAssetId: null
    };
    
    this.listeners = [];
  }

  /**
   * Subscribe to state changes
   * @param {Function} listener - Function to call on state changes
   * @returns {Function} Unsubscribe function
   */
  subscribe(listener) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  /**
   * Update state and notify listeners
   * @param {Object} newState - State update object
   */
  setState(newState) {
    this.state = { ...this.state, ...newState };
    this.listeners.forEach(listener => listener(this.state));
  }

  /**
   * Get current state
   * @returns {Object} Current state
   */
  getState() {
    return this.state;
  }

  /**
   * Load initial application data
   */
  async initialize() {
    this.setState({ error: null, loading: true });
    
    try {
      const [summaryData, configData] = await Promise.all([
        AssetModel.getSummary(),
        ConfigModel.get()
      ]);
      
      this.setState({
        summary: summaryData,
        config: configData,
        loading: false
      });
    } catch (err) {
      this.setState({
        error: err.message,
        loading: false
      });
    }
  }

  /**
   * Refresh application data
   */
  async refreshData() {
    return this.initialize();
  }

  /**
   * Handle errors globally
   * @param {Error} error - Error object
   */
  handleError(error) {
    console.error('App Error:', error);
    this.setState({ error: error.message });
  }

  /**
   * Clear error state
   */
  clearError() {
    this.setState({ error: null });
  }

  // Modal management methods
  openAssetModal(asset = null) {
    this.setState({
      editableAsset: asset,
      isAssetModalOpen: true
    });
  }

  closeAssetModal() {
    this.setState({
      editableAsset: null,
      isAssetModalOpen: false
    });
  }

  openTransactionModal(assetId) {
    this.setState({
      transactionAssetId: assetId,
      isTxModalOpen: true
    });
  }

  closeTransactionModal() {
    this.setState({
      transactionAssetId: null,
      isTxModalOpen: false
    });
  }

  openSettingsModal() {
    this.setState({ isSettingsModalOpen: true });
  }

  closeSettingsModal() {
    this.setState({ isSettingsModalOpen: false });
  }

  openConfirmModal(action, message = null) {
    this.setState({
      confirmAction: action,
      confirmMessage: message,
      isConfirmModalOpen: true
    });
  }

  closeConfirmModal() {
    this.setState({
      confirmAction: null,
      confirmMessage: null,
      isConfirmModalOpen: false
    });
  }

  // Navigation methods
  selectAsset(assetId) {
    this.setState({ selectedAssetId: assetId });
  }

  goToDashboard() {
    this.setState({ selectedAssetId: null });
  }

  setActiveChartAsset(assetId) {
    this.setState({ activeChartAssetId: assetId });
  }

  clearActiveChartAsset() {
    this.setState({ activeChartAssetId: null });
  }

  /**
   * Update configuration
   * @param {Object} newConfig - New configuration
   */
  updateConfig(newConfig) {
    this.setState({
      config: { ...this.state.config, ...newConfig }
    });
  }
}

// Create singleton instance
const appController = new AppController();

/**
 * Custom hook to use the app controller
 * @returns {Object} Controller instance and state
 */
export const useAppController = () => {
  const [state, setState] = useState(appController.getState());

  useEffect(() => {
    return appController.subscribe(setState);
  }, []);

  return {
    ...state,
    controller: appController
  };
};

export default appController;
