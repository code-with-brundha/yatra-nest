import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { UserRole } from '../services/userService';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireVerified?: boolean;
  allowedRoles?: UserRole[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requireVerified = true,
  allowedRoles,
}) => {
  const { loading, isAuthenticated, isEmailVerified, role } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-[#174C3C]">
        <Loader2 className="w-7 h-7 animate-spin text-[#E98B32]" aria-hidden="true" />
        <p className="text-sm font-medium">Verifying your YatraNest session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requireVerified && !isEmailVerified) {
    return <Navigate to="/verify-email" state={{ from: location }} replace />;
  }

  if (allowedRoles && (!role || !allowedRoles.includes(role))) {
    return (
      <div className="min-h-[65vh] flex items-center justify-center px-4 py-12 bg-[#FFF9EF]">
        <div className="max-w-md w-full bg-white rounded-2xl p-7 border border-[#C96F48]/30 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-xl bg-[#C96F48]/15 text-[#9B3B1E] flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#174C3C]">
            Access Restricted
          </h1>
          <p className="text-sm text-[#525B58] leading-relaxed">
            This area is reserved for authorised YatraNest administrators. Your customer account does not have permission to open admin routes.
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              to="/dashboard"
              className="px-5 py-2.5 rounded-lg bg-[#174C3C] text-[#FFF9EF] text-sm font-semibold hover:bg-[#10372B] transition-colors"
            >
              Go to Customer Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export const PublicOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { loading, isAuthenticated, isEmailVerified, role } = useAuth();

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-[#174C3C]">
        <Loader2 className="w-7 h-7 animate-spin text-[#E98B32]" aria-hidden="true" />
        <p className="text-sm font-medium">Loading account session...</p>
      </div>
    );
  }

  if (isAuthenticated && !isEmailVerified) {
    return <Navigate to="/verify-email" replace />;
  }

  if (isAuthenticated && isEmailVerified) {
    return <Navigate to={role === 'admin' ? '/admin' : '/dashboard'} replace />;
  }

  return <>{children}</>;
};
