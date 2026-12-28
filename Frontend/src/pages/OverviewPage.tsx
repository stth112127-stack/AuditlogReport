import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  PortalLayout,
  type PortalSection,
} from "../components/layouts/PortalLayout";
import { useAuth } from "../context/AuthContext";
import { getRoleBadgeClass, SECTION_PATHS } from "../utils/constants";
import { formatCountdown, SECTIONS } from "../utils/format";
import { playClickSound } from "../utils/sound";
import type { Role } from "../types/auth";

export function OverviewPage() {
  const { username, email, role, token, tokenExpiresAt, refreshSession } =
    useAuth();
  const navigate = useNavigate();

  const [now, setNow] = useState(() => Date.now());
  const [refreshing, setRefreshing] = useState(false);
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const currentRole: Role = role ?? "USER";
  const accessibleCount = SECTIONS.filter((s) =>
    s.allowedRoles.includes(currentRole)
  ).length;

  const roleSummary =
    currentRole === "SUPERADMIN"
      ? "You have full administrator access across all sections, user roles, and live security audit logs."
      : currentRole === "ADMIN"
      ? "You can manage your profile and view registered users in the Admin Dashboard. Audit Logs require SUPERADMIN."
      : "You can edit your profile and password. Try clicking Admin Dashboard or Audit Logs to see 403 access control recorded live.";

  const handleSelectSection = (target: PortalSection) => {
    navigate(SECTION_PATHS[target]);
  };

  const handleManualRefresh = async () => {
    playClickSound();
    setRefreshing(true);
    setSessionMessage(null);
    const ok = await refreshSession();
    setSessionMessage(ok ? "Session rotated!" : "Could not refresh session.");
    setRefreshing(false);
  };

  return (
    <PortalLayout activeSection="overview" onSelectSection={handleSelectSection}>
      <section className="welcome-banner">
        <div>
          <h1>Welcome back, {username ?? "Member"}</h1>
          <p>{roleSummary}</p>
        </div>
        <span className={`badge ${getRoleBadgeClass(role)}`}>{currentRole}</span>
      </section>

      <section className="grid-3">
        <div className="card">
          <div className="card-label">Current Role</div>
          <div className="card-value">{currentRole}</div>
          <div className="card-hint">{email ?? "Signed-in account"}</div>
        </div>

        <div className="card">
          <div className="card-label">Session Token</div>
          <div className="card-value">
            <span className={`status-dot ${token ? "" : "offline"}`} />
            {token ? formatCountdown(tokenExpiresAt, now) : "Inactive"}
          </div>
          <div className="session-row">
            <span className="card-hint" style={{ marginTop: 0 }}>
              {sessionMessage ?? "JWT expiry countdown"}
            </span>
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={handleManualRefresh}
              disabled={refreshing}
            >
              {refreshing ? "Refreshing..." : "Refresh Session"}
            </button>
          </div>
        </div>

        <div className="card">
          <div className="card-label">Accessible Sections</div>
          <div className="card-value">
            {accessibleCount} of {SECTIONS.length}
          </div>
          <div className="card-hint">Based on your role permissions</div>
        </div>
      </section>

      <section className="card">
        <h2 className="card-title">Access Overview</h2>
        <p className="card-subtitle">
          Select any section below to open it and verify permissions with the server.
        </p>

        <div className="table-wrap">
          <table className="perm-table">
            <thead>
              <tr>
                <th>Section</th>
                <th>Required Role</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {SECTIONS.map((sec) => {
                const allowed = sec.allowedRoles.includes(currentRole);
                return (
                  <tr key={sec.id}>
                    <td>
                      <div className="perm-name">{sec.title}</div>
                      <div className="perm-desc">{sec.description}</div>
                    </td>
                    <td>{sec.requiredLabel}</td>
                    <td>
                      <span
                        className={`status-pill ${allowed ? "allowed" : "locked"}`}
                      >
                        {allowed ? "✓ Allowed" : "🔒 Restricted"}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => handleSelectSection(sec.id)}
                      >
                        {allowed ? "Open" : "Test Access"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </PortalLayout>
  );
}
