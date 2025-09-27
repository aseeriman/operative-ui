"use client";
import RoleBasedNavbar from './RoleBasedNavbar';

export default function PageLayout({ children, title }) {
  return (
    <div className="min-h-screen bg-gray-100">
      <RoleBasedNavbar />
      
      <div className="container mx-auto p-4 max-w-6xl">
        {/* Page Title */}
        {title && (
          <h1 className="text-2xl font-bold text-gray-800 mb-6 text-center">
            {title}
          </h1>
        )}
        
        {/* Main Content - Same size as job card form */}
        <div className="bg-white shadow-lg rounded-lg p-6 border border-gray-200">
          {children}
        </div>
      </div>
    </div>
  );
}