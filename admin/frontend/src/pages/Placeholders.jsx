import React from 'react';

const PlaceholderPage = ({ title }) => (
  <div className="flex flex-col items-center justify-center h-[60vh] text-center border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-3xl bg-gray-50/50 dark:bg-gray-900/50">
    <div className="p-4 bg-white dark:bg-gray-800 rounded-full shadow-sm mb-4">
      <svg className="w-8 h-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
      </svg>
    </div>
    <h2 className="text-xl font-bold text-gray-900 dark:text-white">{title}</h2>
    <p className="text-gray-500 dark:text-gray-400 mt-2 max-w-sm">
      This module is currently under development. Please check back later.
    </p>
  </div>
);

export const Categories = () => <PlaceholderPage title="Category Management" />;
export const Reviews = () => <PlaceholderPage title="Review Moderation" />;
export const Notifications = () => <PlaceholderPage title="Notification Center" />;
export const Analytics = () => <PlaceholderPage title="Analytics & Reports" />;
export const Conversations = () => <PlaceholderPage title="Customer Conversations" />;
