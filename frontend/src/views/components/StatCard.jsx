/**
 * StatCard Component - Reusable statistics display card
 * Part of the View layer in MVC architecture
 */

import React from 'react';

const StatCard = ({ title, value, children }) => (
  <div className="bg-white p-4 rounded-lg shadow">
    <h2 className="text-sm font-semibold mb-1 text-gray-600">{title}</h2>
    {children || <p className="text-2xl font-bold truncate">{value}</p>}
  </div>
);

export default StatCard;
