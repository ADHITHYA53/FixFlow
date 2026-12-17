import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { getDashboardPath } from "../constants/issueOptions";
import { authAPI, getErrorMessage } from "../services/api";
import ErrorBanner from "../components/ErrorBanner";
import LoadingSpinner from "../components/LoadingSpinner";

export default function Register() {
  const { register, user, loading: authLoading, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [pendingVerificationEmail, setPendingVerificationEmail] = useState("");
  const [resendStatus, setResendStatus] = useState("");
  const [resending, setResending] = useState(false);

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

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setError("Full name must be at least 2 characters long.");
      return;
    }

    if (!trimmedEmail) {
      setError("Please enter a valid email address.");
      return;
    }

    if (password.length < 6 || !/\S/.test(password)) {
      setError("Password must be at least 6 non-whitespace characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await register({
        name: trimmedName,
        email: trimmedEmail,
        password,
      });
      if (data?.requiresVerification === false && data?.user) {
        navigate(getDashboardPath(data.user.role), { replace: true });
        return;
      }
      setPendingVerificationEmail(trimmedEmail);
      setResendStatus("");
    } catch (err) {
      setError(getErrorMessage(err, "Registration failed. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!pendingVerificationEmail) return;
    setError("");
    setResendStatus("");
    setResending(true);
    try {
      const res = await authAPI.resendVerification(pendingVerificationEmail);
      setResendStatus(
        res.data?.message || "A new verification email has been sent."
      );
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to resend verification email.")
      );
    } finally {
      setResending(false);
    }
  };

  if (pendingVerificationEmail) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-brand">
            <span className="brand-mark">FF</span>
            <span className="brand-name">FixFlow</span>
          </div>

          <h1 className="auth-title">Verify your email address</h1>
          <p className="auth-subtitle">
            We sent a verification link to{" "}
            <strong>{pendingVerificationEmail}</strong>. Please open the link in
            your email before signing in.
          </p>

          <ErrorBanner message={error} onDismiss={() => setError("")} />

          {resendStatus && (
            <div className="alert alert-success" role="status">
              <span>{resendStatus}</span>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <Link
              to="/login"
              className="btn btn-primary"
              style={{ width: "100%", textDecoration: "none" }}
            >
              Go to Sign In
            </Link>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ width: "100%" }}
              onClick={handleResend}
              disabled={resending}
            >
              {resending ? "Sending..." : "Resend Verification Email"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark">FF</span>
          <span className="brand-name">FixFlow</span>
        </div>

        <h1 className="auth-title">Create your account</h1>
        <p className="auth-subtitle">
          Register as a standard User to report and track maintenance issues.
        </p>

        <ErrorBanner message={error} onDismiss={() => setError("")} />

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="reg-name">
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              className="form-control"
              placeholder="Aarav Sharma"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="reg-email">
              Email Address
            </label>
            <input
              id="reg-email"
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
            <label className="form-label" htmlFor="reg-password">
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              className="form-control"
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              maxLength={72}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="reg-confirm">
              Confirm Password
            </label>
            <input
              id="reg-confirm"
              type="password"
              className="form-control"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              maxLength={72}
              required
            />
            <span className="form-hint">
              Technician and Admin accounts are provisioned separately by an
              administrator.
            </span>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: "100%" }}
            disabled={submitting}
          >
            {submitting ? "Creating account..." : "Create Account"}
          </button>
        </form>

        <div className="auth-footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </div>
      </div>
    </div>
  );
}
