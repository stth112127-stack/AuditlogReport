import { Link, useLocation, useNavigate } from "react-router-dom";
import { PortalLayout } from "../components/layouts/PortalLayout";
import { useAuth } from "../context/AuthContext";
import { SECTION_PATHS } from "../utils/constants";

export function NotFoundPage() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (token) {
    return (
      <PortalLayout
        activeSection={null}
        onSelectSection={(sec) => navigate(SECTION_PATHS[sec])}
      >
        <section className="access-card denied" style={{ maxWidth: 640, margin: "40px auto" }}>
          <div className="access-head">
            <div className="access-icon" aria-hidden="true">🧭</div>
            <div>
              <h2 className="access-title">404 — Page Not Found</h2>
              <p className="access-message">
                The URL <span className="mono">{location.pathname}</span> does not exist
                in RoleBasePortal. You are still signed in.
              </p>
              <div style={{ marginTop: 16, display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn-primary btn-inline"
                  onClick={() => navigate(-1)}
                >
                  ← Go Back
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => navigate("/overview", { replace: true })}
                >
                  Back to Overview
                </button>
              </div>
            </div>
          </div>
        </section>
      </PortalLayout>
    );
  }

  return (
    <div className="auth-shell">
      <section className="auth-brand">
        <div className="auth-brand-top">
          <span className="brand-icon">🔐</span>
          <span>RoleBasePortal</span>
        </div>
        <div>
          <h1>Page not found</h1>
          <p>
            The page you requested could not be found. Sign in to access your
            workspace.
          </p>
        </div>
        <small>Secure Portal UI</small>
      </section>

      <section className="auth-panel">
        <div className="auth-card" style={{ textAlign: "center" }}>
          <div style={{ fontSize: "2.4rem", marginBottom: 8 }}>🧭</div>
          <h2>404 — Not Found</h2>
          <p className="auth-subtitle">
            <span className="mono">{location.pathname}</span> does not exist.
          </p>
          <Link to="/login" className="btn-primary" style={{ display: "inline-block", textDecoration: "none" }}>
            Go to Sign in
          </Link>
        </div>
      </section>
    </div>
  );
}
