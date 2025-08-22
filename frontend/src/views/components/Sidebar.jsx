/**
 * Sidebar Component - Collapsible navigation sidebar
 * Part of the View layer in MVC architecture
 */

import React from 'react';

const Sidebar = ({ 
  isOpen,
  onToggle,
  currentView, 
  onNavigateToDashboard, 
  onNavigateToCapitalGains, 
  onNavigateToImport,
  onNavigateToBankAccountImport,
  onOpenAddAssetModal,
  onOpenSettingsModal,
  onOpenClearDataModal
}) => {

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
      // Close sidebar on mobile after navigation
      if (window.innerWidth < 768) {
        onToggle();
      }
    }
  };

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 md:hidden"
          onClick={onToggle}
        />
      )}

      {/* Sidebar */}
      <div className={`
        fixed top-0 left-0 h-full bg-white shadow-lg z-50 transform transition-transform duration-300 ease-in-out
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
        w-64 md:w-72
      `}>
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-blue-600 text-white">
          <div className="flex items-center gap-3">
            <i className="fas fa-chart-line text-xl"></i>
            <h1 className="font-bold text-lg">Investment Tracker</h1>
          </div>
          <button 
            onClick={onToggle}
            className="p-2 hover:bg-blue-700 rounded-md transition-colors flex items-center justify-center"
            title="Close Menu"
          >
            <svg 
              width="16" 
              height="16" 
              viewBox="0 0 24 24" 
              fill="none" 
              stroke="currentColor" 
              strokeWidth="2"
              className="w-4 h-4"
            >
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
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
