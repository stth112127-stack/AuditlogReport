import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { AuthService } from "../services/AuthService";
import { EyeIcon } from "../components/EyeIcon";
import { isPasswordAcceptable, PasswordStrength } from "../components/PasswordStrength";
import { EMAIL_REGEX } from "../utils/constants";
import { playClickSound } from "../utils/sound";
import type { APIResponse } from "../types/auth";

export function ForgotPasswordPage() {
  const navigate = useNavigate();

  const [step, setStep] = useState<"request" | "reset">("request");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [issuedToken, setIssuedToken] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRequestToken = async (e: FormEvent) => {
    e.preventDefault();
    playClickSound();
    setError(null);
    setSuccess(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    try {
      const res = await AuthService.forgotPassword(trimmedEmail);
      if (res.success && res.data?.resetToken) {
        setIssuedToken(res.data.resetToken);
        setToken(res.data.resetToken);
        setSuccess("Reset token generated! It expires in 10 minutes.");
        setStep("reset");
      } else {
        setError(res.message || "Could not start password reset.");
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data) {
        const body = err.response.data as APIResponse<unknown>;
        setError(body.message || "Could not find an account for that email.");
      } else {
        setError("Cannot reach backend server (http://localhost:8080).");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    playClickSound();
    setError(null);
    setSuccess(null);

    if (!token.trim()) {
      setError("Reset token is required.");
      return;
    }
    if (!isPasswordAcceptable(newPassword)) {
      setError("Use 8 characters with at least 3 character types.");
      return;
    }
    if (confirmPassword !== newPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await AuthService.resetPassword(token.trim(), newPassword);
      if (res.success) {
        setSuccess("Password reset successfully! Redirecting to sign in...");
        setTimeout(() => navigate("/login", { replace: true }), 1000);
      } else {
        setError(res.message || "Could not reset password.");
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data) {
        const body = err.response.data as APIResponse<unknown>;
        setError(body.message || "Invalid or expired reset token.");
      } else {
        setError("Cannot reach backend server (http://localhost:8080).");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <section className="auth-brand">
        <div className="auth-brand-top">
          <span className="brand-icon">🔐</span>
          <span>RoleBasePortal</span>
        </div>

        <div>
          <h1>Reset your password</h1>
          <p>
            Request a one-time reset token valid for 10 minutes to regain access
            to your account securely.
          </p>
        </div>

        <small>Secure Portal UI</small>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <h2>{step === "request" ? "Forgot password?" : "Set a new password"}</h2>
          <p className="auth-subtitle">
            {step === "request"
              ? "Enter your account email to generate a reset token."
              : "Use the one-time token below and choose a new 8-character password."}
          </p>

          {error && <div className="alert-error">{error}</div>}
          {success && <div className="alert-success">{success}</div>}

          {step === "request" ? (
            <form onSubmit={handleRequestToken} noValidate>
              <div className="field">
                <label htmlFor="fp-email">Email</label>
                <input
                  id="fp-email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <button className="btn-primary" type="submit" disabled={loading}>
                {loading ? "Requesting..." : "Get reset token"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} noValidate>
              {issuedToken && (
                <div className="demo-token-box">
                  <strong>Demo Mode:</strong> In production, this link/token is sent
                  to your email. We pre-filled it for testing:
                  <div className="demo-token-value">{issuedToken}</div>
                </div>
              )}

              <div className="field">
                <label htmlFor="fp-token">Reset Token</label>
                <input
                  id="fp-token"
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste reset token"
                />
              </div>

              <div className="field">
                <label htmlFor="fp-new-pw">New Password</label>
                <div className="password-wrap">
                  <input
                    id="fp-new-pw"
                    type={showNew ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Exactly 8 characters"
                    maxLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value.slice(0, 8))}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowNew((prev) => !prev)}
                    aria-label={showNew ? "Hide password" : "Show password"}
                  >
                    <EyeIcon visible={showNew} />
                  </button>
                </div>
                <PasswordStrength password={newPassword} />
              </div>

              <div className="field">
                <label htmlFor="fp-confirm-pw">Confirm New Password</label>
                <div className="password-wrap">
                  <input
                    id="fp-confirm-pw"
                    type={showConfirm ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Re-enter 8 characters"
                    maxLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value.slice(0, 8))}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                  >
                    <EyeIcon visible={showConfirm} />
                  </button>
                </div>
              </div>

              <button className="btn-primary" type="submit" disabled={loading}>
                {loading ? "Resetting..." : "Reset password"}
              </button>
            </form>
          )}

          <p className="auth-footer">
            Remembered it? <Link to="/login">Back to Sign in</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
