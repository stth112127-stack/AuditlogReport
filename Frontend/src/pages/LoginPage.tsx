import { type FormEvent, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { EyeIcon } from "../components/EyeIcon";
import { EMAIL_REGEX } from "../utils/constants";
import { playClickSound } from "../utils/sound";
import type { APIResponse } from "../types/auth";

export function LoginPage() {
  const { login, verifyTwoFactor } = useAuth();
  const navigate = useNavigate();

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // 2FA OTP step
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [otp, setOtp] = useState("");

  // Account lockout countdown (from backend 429)
  const [lockSeconds, setLockSeconds] = useState(0);

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockSeconds]);

  const isLocked = lockSeconds > 0;

  const validate = () => {
    const errors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = "Email is required.";
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = "Please enter a valid email address.";
    }

    if (!password) {
      errors.password = "Password is required.";
    } else if (password.length !== 8) {
      errors.password = "Password must be exactly 8 characters.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    playClickSound();
    setError(null);

    if (!validate()) {
      const target = !email.trim() || !EMAIL_REGEX.test(email.trim())
        ? emailRef.current
        : passwordRef.current;
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        target.focus({ preventScroll: true });
      }
      return;
    }

    setSubmitting(true);
    try {
      const res = await login({ email: email.trim().toLowerCase(), password });
      if (res.success && res.data?.requiresTwoFactor && res.data.challengeToken) {
        setChallengeToken(res.data.challengeToken);
        setDemoOtp(res.data.demoOtp ?? null);
        setOtp("");
      } else if (res.success) {
        navigate("/overview", { replace: true });
      } else {
        setError(res.message || "Invalid email or password.");
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data) {
        const body = err.response.data as APIResponse<unknown>;
        if (err.response.status === 429) {
          const match = (body.message ?? "").match(/(\d+)\s*second/i);
          const secs = match ? Math.max(1, Number(match[1])) : 60;
          setLockSeconds(secs);
          setError(null);
        } else {
          setError(body.message || "Invalid email or password.");
        }
      } else {
        setError("Cannot reach backend server (http://localhost:8080).");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    playClickSound();
    if (!challengeToken) return;
    setError(null);

    if (otp.trim().length !== 6) {
      setError("Please enter the 6-digit verification code.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await verifyTwoFactor(challengeToken, otp.trim());
      if (res.success) {
        navigate("/overview", { replace: true });
      } else {
        setError(res.message || "Invalid 6-digit code.");
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data) {
        const body = err.response.data as APIResponse<unknown>;
        setError(body.message || "Invalid or expired verification code.");
      } else {
        setError("Cannot reach backend server (http://localhost:8080).");
      }
    } finally {
      setSubmitting(false);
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
          <h1>RoleBasePortal</h1>
          <p>
            Role-aware workspace access with stateless JWT tokens, HttpOnly
            refresh sessions, 2FA OTP verification, and live audit logging.
          </p>
        </div>

        <small>Secure Portal UI</small>
      </section>

      <section className="auth-panel">
        {!challengeToken ? (
          <form className="auth-card" onSubmit={handleSubmit} noValidate>
            <h2>Welcome back</h2>
            <p className="auth-subtitle">Sign in with your email to continue.</p>

            {isLocked && (
              <div className="alert-error">
                Too many failed attempts. Account locked — try again in{" "}
                <strong>{lockSeconds}s</strong>.
              </div>
            )}
            {!isLocked && error && <div className="alert-error">{error}</div>}

            <div className="field">
              <label htmlFor="email">Email</label>
              <input
                ref={emailRef}
                id="email"
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                disabled={isLocked}
                className={fieldErrors.email ? "input-error" : ""}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
              />
              {fieldErrors.email && <div className="field-error">{fieldErrors.email}</div>}
            </div>

            <div className="field">
              <div className="field-label-row">
                <label htmlFor="password">Password</label>
                <Link to="/forgot-password" className="field-link">
                  Forgot password?
                </Link>
              </div>
              <div className="password-wrap">
                <input
                  ref={passwordRef}
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter 8-character password"
                  maxLength={8}
                  disabled={isLocked}
                  className={fieldErrors.password ? "input-error" : ""}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value.slice(0, 8));
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: undefined }));
                    }
                  }}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  <EyeIcon visible={showPassword} />
                </button>
              </div>
              {fieldErrors.password && (
                <div className="field-error">{fieldErrors.password}</div>
              )}
            </div>

            <button className="btn-primary" type="submit" disabled={submitting || isLocked}>
              {isLocked
                ? `Locked (${lockSeconds}s)`
                : submitting
                ? "Signing in..."
                : "Sign in"}
            </button>

            <p className="auth-footer">
              Need an account? <Link to="/register">Create one</Link>
            </p>
          </form>
        ) : (
          <form className="auth-card" onSubmit={handleVerifyOtp} noValidate>
            <h2>Two-Factor Verification</h2>
            <p className="auth-subtitle">
              Enter the 6-digit OTP code for <strong>{email}</strong>.
            </p>

            {error && <div className="alert-error">{error}</div>}

            {demoOtp && (
              <div className="demo-token-box">
                <strong>Demo 2FA Mode:</strong> In production this code is sent via
                SMS/Email. Your 6-digit OTP is:
                <div className="demo-token-value otp-code">{demoOtp}</div>
              </div>
            )}

            <div className="field">
              <label htmlFor="otp">6-Digit OTP Code</label>
              <input
                id="otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                className="otp-input"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                autoFocus
              />
            </div>

            <button className="btn-primary" type="submit" disabled={submitting}>
              {submitting ? "Verifying..." : "Verify & Sign in"}
            </button>

            <p className="auth-footer">
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => {
                  setChallengeToken(null);
                  setDemoOtp(null);
                  setOtp("");
                  setError(null);
                }}
              >
                ← Back to Sign in
              </button>
            </p>
          </form>
        )}
      </section>
    </div>
  );
}
