import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center">
        <p className="text-slate-500 text-xs font-medium">Verifying session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    const isFacultyOrAdmin = location.pathname.startsWith('/admin');
    return (
      <Navigate
        to={isFacultyOrAdmin ? '/login/faculty' : '/login/student'}
        state={{ from: location }}
        replace
      />
    );
  }

  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center p-6">
        <div className="krono-card max-w-md w-full p-6 rounded-lg text-center space-y-3">
          <div className="text-xs font-mono uppercase text-rose-700 font-semibold">
            403 &middot; Restricted Access
          </div>
          <h2 className="text-base font-bold text-slate-900">Insufficient Permissions</h2>
          <p className="text-slate-600 text-xs leading-relaxed">
            Your current role (<span className="font-mono">{user.role}</span>) does not have permission to view this page.
          </p>
          <div className="pt-2">
            <Link to="/dashboard" className="krono-btn krono-btn-primary text-xs">
              Return to Exam Venues
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
};

export default ProtectedRoute;
