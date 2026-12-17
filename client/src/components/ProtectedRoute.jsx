import { Navigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { getDashboardPath } from "../constants/issueOptions";
import LoadingSpinner from "./LoadingSpinner";

export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading, isAuthenticated } = useAuth();

  if (loading) {
    return (
      <div className="auth-page">
        <LoadingSpinner message="Verifying your session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getDashboardPath(user.role)} replace />;
  }

  return children;
}
