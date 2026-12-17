import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { getDashboardPath } from "../constants/issueOptions";
import { authAPI, getErrorMessage } from "../services/api";
import ErrorBanner from "../components/ErrorBanner";
import LoadingSpinner from "../components/LoadingSpinner";

export default function Login() {
  const { login, user, loading: authLoading, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resendSuccess, setResendSuccess] = useState("");
  const [resending, setResending] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const verifiedNotice = location.state?.verifiedMessage || "";

  if (authLoading) {
    return (
      <div className="auth-page">
        <LoadingSpinner message="Checking session..." />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to={getDashboardPath(user.role)} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setNeedsVerification(false);
    setResendSuccess("");

    if (!email.trim() || !password) {
      setError("Please enter both your email and password.");
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login({
        email: email.trim(),
        password,
      });
      navigate(getDashboardPath(loggedInUser.role), { replace: true });
    } catch (err) {
      if (err?.response?.data?.code === "EMAIL_NOT_VERIFIED") {
        setNeedsVerification(true);
      }
      setError(getErrorMessage(err, "Invalid email or password."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!email.trim()) {
      setError("Enter your email address above to resend the verification link.");
      return;
    }

    setResending(true);
    setResendSuccess("");
    setError("");
    try {
      const res = await authAPI.resendVerification(email.trim());
      setResendSuccess(
        res.data?.message ||
          "A new verification email has been sent. Please check your inbox."
      );
      setNeedsVerification(false);
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to resend verification email.")
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark">FF</span>
          <span className="brand-name">FixFlow</span>
        </div>

        <h1 className="auth-title">Sign in to your account</h1>
        <p className="auth-subtitle">
          Issue &amp; Maintenance Management System
        </p>

        {verifiedNotice && (
          <div className="alert alert-success" role="status">
            <span>{verifiedNotice}</span>
          </div>
        )}

        {resendSuccess && (
          <div className="alert alert-success" role="status">
            <span>{resendSuccess}</span>
          </div>
        )}

        <ErrorBanner message={error} onDismiss={() => setError("")} />

        {needsVerification && (
          <div style={{ marginBottom: "16px" }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ width: "100%" }}
              onClick={handleResendVerification}
              disabled={resending}
            >
              {resending ? "Sending..." : "Resend Verification Email"}
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="login-email">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              className="form-control"
              placeholder="name@organization.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="login-password">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              className="form-control"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: "100%" }}
            disabled={submitting}
          >
            {submitting ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="auth-footer">
          Don&apos;t have an account?{" "}
          <Link to="/register">Create a User account</Link>
        </div>
      </div>
    </div>
  );
}
