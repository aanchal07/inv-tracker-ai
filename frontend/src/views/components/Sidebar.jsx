/**
 * Sidebar Component - Collapsible navigation sidebar
 * Part of the View layer in MVC architecture
 */

import React, { useRef, useEffect } from 'react';

const Sidebar = ({ 
  isOpen,
  onToggle,
  currentView, 
  onNavigateToDashboard, 
  onNavigateToCapitalGains, 
  onNavigateToAssetGroups,
  onNavigateToArchivedAssets,
  onNavigateToImport,
  onNavigateToBankAccountImport,
  onNavigateToStockImport,
  onOpenAddAssetModal,
  onOpenSettingsModal,
  onOpenClearDataModal
}) => {
  const sidebarRef = useRef(null);

  // Handle click outside to close sidebar
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (isOpen && sidebarRef.current && !sidebarRef.current.contains(event.target)) {
        onToggle();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onToggle]);

  const menuItems = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: 'fas fa-chart-line',
      action: onNavigateToDashboard,
      active: currentView === 'dashboard'
    },
    {
      id: 'capital-gains',
      label: 'Capital Gains',
      icon: 'fas fa-coins',
      action: onNavigateToCapitalGains,
      active: currentView === 'capital-gains'
    },
    {
      id: 'asset-groups',
      label: 'Asset Groups',
      icon: 'fas fa-layer-group',
      action: onNavigateToAssetGroups,
      active: currentView === 'asset-groups'
    },
    {
      id: 'archived-assets',
      label: 'Archived Assets',
      icon: 'fas fa-archive',
      action: onNavigateToArchivedAssets,
      active: currentView === 'archived-assets'
    },
    {
      type: 'divider'
    },
    {
      id: 'import-fds',
      label: 'Import FDs',
      icon: 'fas fa-upload',
      action: onNavigateToImport,
      active: currentView === 'bulk-import'
    },
    {
      id: 'import-bank-accounts',
      label: 'Import Bank Accounts',
      icon: 'fas fa-building-columns',
      action: onNavigateToBankAccountImport,
      active: currentView === 'bank-account-import'
    },
    {
      id: 'import-stocks',
      label: 'Import Stocks',
      icon: 'fas fa-chart-line',
      action: onNavigateToStockImport,
      active: currentView === 'stock-import'
    },
    {
      type: 'divider'
    },
    {
      id: 'add-asset',
      label: 'Add Asset',
      icon: 'fas fa-plus',
      action: onOpenAddAssetModal,
      active: false
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: 'fas fa-cog',
      action: onOpenSettingsModal,
      active: false
    },
    {
      id: 'clear-data',
      label: 'Clear All Data',
      icon: 'fas fa-trash',
      action: onOpenClearDataModal,
      active: false,
      danger: true
    }
  ];

  const handleItemClick = (item) => {
    if (item.action) {
      item.action();
      // Close sidebar after navigation
      onToggle();
    }
  };

  return (
    <>


      {/* Sidebar */}
      <div 
        ref={sidebarRef}
        className={`
          fixed top-0 left-0 h-full bg-white shadow-lg z-50 transform transition-transform duration-300 ease-in-out
          ${isOpen ? 'translate-x-0' : '-translate-x-full'}
          w-64 md:w-72
        `}
      >
        {/* Header */}
        <div className="flex items-center p-4 border-b border-gray-200 bg-blue-600 text-white">
          <div className="flex items-center gap-3">
            <i className="fas fa-chart-line text-xl"></i>
            <h1 className="font-bold text-lg">Investment Tracker</h1>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="p-4 space-y-2">
          {menuItems.map((item, index) => {
            if (item.type === 'divider') {
              return (
                <div key={index} className="border-t border-gray-200 my-3" />
              );
            }

            return (
              <button
                key={item.id}
                onClick={() => handleItemClick(item)}
                className={`
                  w-full flex items-center gap-3 px-3 py-2 rounded-md text-left transition-colors
                  ${item.active 
                    ? 'bg-blue-100 text-blue-700 font-medium' 
                    : item.danger
                      ? 'text-red-600 hover:bg-red-50'
                      : 'text-gray-700 hover:bg-gray-100'
                  }
                `}
              >
                <i className={`${item.icon} w-5 text-center`}></i>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-200 bg-gray-50">
          <p className="text-xs text-gray-500 text-center">
            Investment Tracker v1.0
          </p>
        </div>
      </div>


    </>
  );
};

export default Sidebar;
