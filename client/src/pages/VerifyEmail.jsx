import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { authAPI, getErrorMessage } from "../services/api";
import ErrorBanner from "../components/ErrorBanner";
import LoadingSpinner from "../components/LoadingSpinner";

export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";

  const [status, setStatus] = useState(() =>
    token ? "verifying" : "error"
  );
  const [message, setMessage] = useState(() =>
    token ? "" : "Verification token is missing from the link."
  );

  const [resendEmail, setResendEmail] = useState("");
  const [resendSuccess, setResendSuccess] = useState("");
  const [resendError, setResendError] = useState("");
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!token) return undefined;

    let active = true;
    authAPI
      .verifyEmail(token)
      .then((res) => {
        if (!active) return;
        setStatus("success");
        setMessage(
          res.data?.message ||
            "Your email has been verified. You can now sign in."
        );
      })
      .catch((err) => {
        if (!active) return;
        setStatus("error");
        setMessage(
          getErrorMessage(
            err,
            "Verification failed. The link may be invalid or expired."
          )
        );
      });

    return () => {
      active = false;
    };
  }, [token]);

  const handleResend = async (e) => {
    e.preventDefault();
    setResendError("");
    setResendSuccess("");

    if (!resendEmail.trim()) {
      setResendError("Please enter your email address.");
      return;
    }

    setResending(true);
    try {
      const res = await authAPI.resendVerification(resendEmail.trim());
      setResendSuccess(
        res.data?.message || "A new verification email has been sent."
      );
    } catch (err) {
      setResendError(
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

        <h1 className="auth-title">Email Verification</h1>

        {status === "verifying" && (
          <LoadingSpinner message="Verifying your email address..." />
        )}

        {status === "success" && (
          <>
            <div className="alert alert-success" role="status">
              <span>{message}</span>
            </div>
            <Link
              to="/login"
              state={{ verifiedMessage: message }}
              className="btn btn-primary"
              style={{ width: "100%", textDecoration: "none" }}
            >
              Sign In to FixFlow
            </Link>
          </>
        )}

        {status === "error" && (
          <>
            <ErrorBanner message={message} />

            <p className="auth-subtitle" style={{ marginBottom: "14px" }}>
              Need a new verification link? Enter your registered email address
              below.
            </p>

            {resendSuccess && (
              <div className="alert alert-success" role="status">
                <span>{resendSuccess}</span>
              </div>
            )}

            <ErrorBanner
              message={resendError}
              onDismiss={() => setResendError("")}
            />

            <form onSubmit={handleResend}>
              <div className="form-group">
                <label className="form-label" htmlFor="resend-email">
                  Email Address
                </label>
                <input
                  id="resend-email"
                  type="email"
                  className="form-control"
                  placeholder="name@organization.edu"
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  required
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: "100%" }}
                disabled={resending}
              >
                {resending ? "Sending..." : "Resend Verification Email"}
              </button>
            </form>

            <div className="auth-footer">
              <Link to="/login">Back to Sign In</Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
