import { useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { AuthService } from "../services/AuthService";
import { EyeIcon } from "../components/EyeIcon";
import { isPasswordAcceptable, PasswordStrength } from "../components/PasswordStrength";
import { EMAIL_REGEX } from "../utils/constants";
import { playClickSound } from "../utils/sound";
import type { APIResponse, Role } from "../types/auth";

const ROLE_OPTIONS: { value: Role; title: string; desc: string; badgeClass: string }[] = [
  {
    value: "USER",
    title: "USER",
    desc: "Access your personal profile only.",
    badgeClass: "role-user",
  },
  {
    value: "ADMIN",
    title: "ADMIN",
    desc: "Personal profile + Admin dashboard.",
    badgeClass: "role-admin",
  },
  {
    value: "SUPERADMIN",
    title: "SUPERADMIN",
    desc: "Full access including Audit logs.",
    badgeClass: "role-superadmin",
  },
];

interface FieldErrors {
  username?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export function RegisterPage() {
  const navigate = useNavigate();

  const usernameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [role, setRole] = useState<Role>("USER");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const focusFirstError = (errors: FieldErrors) => {
    const target = errors.username
      ? usernameRef.current
      : errors.email
      ? emailRef.current
      : errors.password
      ? passwordRef.current
      : errors.confirmPassword
      ? confirmRef.current
      : null;

    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      target.focus({ preventScroll: true });
    }
  };

  const validate = (): FieldErrors => {
    const errors: FieldErrors = {};
    const trimmedName = username.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      errors.username = "Display name is required.";
    } else if (trimmedName.length < 2) {
      errors.username = "Display name must be at least 2 characters.";
    } else if (trimmedName.length > 50) {
      errors.username = "Display name must be under 50 characters.";
    }

    if (!trimmedEmail) {
      errors.email = "Email is required.";
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = "Please enter a valid email address.";
    }

    if (!password) {
      errors.password = "Password is required.";
    } else if (!isPasswordAcceptable(password)) {
      errors.password = "Use 8 characters with at least 3 character types.";
    }

    if (!confirmPassword) {
      errors.confirmPassword = "Please confirm your password.";
    } else if (confirmPassword !== password) {
      errors.confirmPassword = "Passwords do not match.";
    }

    setFieldErrors(errors);
    return errors;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    playClickSound();
    setError(null);
    setSuccess(null);

    const errors = validate();
    if (Object.keys(errors).length > 0) {
      focusFirstError(errors);
      return;
    }

    setLoading(true);
    try {
      const res = await AuthService.register({
        username: username.trim(),
        email: email.trim().toLowerCase(),
        password,
        role,
      });
      if (res.success) {
        setSuccess("Account created! Redirecting to sign in...");
        setTimeout(() => navigate("/login"), 800);
      } else {
        setError(res.message || "Registration failed. Please try again.");
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data) {
        const body = err.response.data as APIResponse<unknown>;
        const msg = body.message || `Request failed (HTTP ${err.response.status})`;
        if (err.response.status === 409 || msg.toLowerCase().includes("email")) {
          const emailErr: FieldErrors = { email: msg };
          setFieldErrors((prev) => ({ ...prev, ...emailErr }));
          focusFirstError(emailErr);
        } else {
          setError(msg);
        }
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
          <h1>Explore Role-Based Access Control</h1>
          <p>
            Create a demo account and choose a role to see how permissions change
            across the portal in real time.
          </p>
          <ul className="auth-feature-list">
            <li>✓ Clear access levels for USER, ADMIN, and SUPERADMIN</li>
            <li>✓ Protected endpoints backed by Spring Security &amp; JWT</li>
            <li>✓ Live audit logs and instant 403 Forbidden feedback</li>
          </ul>
        </div>

        <small>Secure Portal UI</small>
      </section>

      <section className="auth-panel">
        <form className="auth-card" onSubmit={handleSubmit} noValidate>
          <h2>Create an account</h2>
          <p className="auth-subtitle">Pick a demo role to get started.</p>

          {error && <div className="alert-error">{error}</div>}
          {success && <div className="alert-success">{success}</div>}

          <div className="field">
            <label htmlFor="reg-username">Username</label>
            <input
              ref={usernameRef}
              id="reg-username"
              type="text"
              autoComplete="name"
              placeholder="e.g. Lin Pyae Nyein"
              className={fieldErrors.username ? "input-error" : ""}
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (fieldErrors.username) {
                  setFieldErrors((prev) => ({ ...prev, username: undefined }));
                }
              }}
            />
            {fieldErrors.username && (
              <div className="field-error">{fieldErrors.username}</div>
            )}
          </div>

          <div className="field">
            <label htmlFor="reg-email">Email</label>
            <input
              ref={emailRef}
              id="reg-email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              className={fieldErrors.email ? "input-error" : ""}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
            />
            {fieldErrors.email && (
              <div className="field-error">{fieldErrors.email}</div>
            )}
          </div>

          <div className="field">
            <label htmlFor="reg-password">Password</label>
            <div className="password-wrap">
              <input
                ref={passwordRef}
                id="reg-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Exactly 8 characters"
                maxLength={8}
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
            <PasswordStrength password={password} />
            {fieldErrors.password && (
              <div className="field-error">{fieldErrors.password}</div>
            )}
          </div>

          <div className="field">
            <label htmlFor="reg-confirm">Confirm Password</label>
            <div className="password-wrap">
              <input
                ref={confirmRef}
                id="reg-confirm"
                type={showConfirm ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Re-enter 8 characters"
                maxLength={8}
                className={fieldErrors.confirmPassword ? "input-error" : ""}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value.slice(0, 8));
                  if (fieldErrors.confirmPassword) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      confirmPassword: undefined,
                    }));
                  }
                }}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                title={showConfirm ? "Hide confirm password" : "Show confirm password"}
              >
                <EyeIcon visible={showConfirm} />
              </button>
            </div>
            {fieldErrors.confirmPassword && (
              <div className="field-error">{fieldErrors.confirmPassword}</div>
            )}
          </div>

          <div className="field">
            <label>Demo Role</label>
            <div className="role-cards" role="radiogroup" aria-label="Demo Role">
              {ROLE_OPTIONS.map((opt) => {
                const selected = role === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`role-card ${selected ? "selected" : ""}`}
                    onClick={() => {
                      playClickSound();
                      setRole(opt.value);
                    }}
                  >
                    <div>
                      <div className="role-card-title">{opt.title}</div>
                      <div className="role-card-desc">{opt.desc}</div>
                    </div>
                    <span className={`badge ${opt.badgeClass}`}>
                      {selected ? "Selected" : "Choose"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <button className="btn-primary" type="submit" disabled={loading}>
            {loading ? "Creating account..." : "Create account"}
          </button>

          <p className="auth-footer">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </form>
      </section>
    </div>
  );
}
