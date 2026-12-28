import { type ReactNode, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { PortalLayout, type PortalSection } from "./layouts/PortalLayout";
import { SECTION_PATHS } from "../utils/constants";
import type { SectionConfig } from "../utils/format";
import type { APIResponse, Role } from "../types/auth";

export interface ApiResult {
  status: number;
  ok: boolean;
  message: string;
  requestUrl: string;
  payload: Record<string, unknown> | null;
  raw: unknown;
}

export function toErrorApiResult(err: unknown, requestUrl: string): ApiResult {
  if (axios.isAxiosError(err) && err.response) {
    const body = err.response.data as APIResponse<Record<string, unknown>>;
    return {
      status: err.response.status,
      ok: false,
      message:
        body?.message ??
        (err.response.status === 403
          ? "You do not have permission to view this section."
          : "Your session is missing or expired."),
      requestUrl,
      payload: body?.data ?? null,
      raw: err.response.data,
    };
  }
  return {
    status: 0,
    ok: false,
    message: "Cannot reach backend server (http://localhost:8080).",
    requestUrl,
    payload: null,
    raw: { error: "Network error" },
  };
}

interface SectionResultShellProps {
  config: SectionConfig;
  result: ApiResult | null;
  loading: boolean;
  onRefresh: () => void;
  toast?: { type: "ok" | "err"; text: string } | null;
  modals?: ReactNode;
  children: ReactNode;
}

export function SectionResultShell({
  config,
  result,
  loading,
  onRefresh,
  toast,
  modals,
  children,
}: SectionResultShellProps) {
  const { role, logout } = useAuth();
  const navigate = useNavigate();
  const [showTech, setShowTech] = useState(false);

  const currentRole: Role = role ?? "USER";
  const isInitialLoading = loading && !result;

  const handleSelectSection = (target: PortalSection) => {
    if (target === config.id) {
      onRefresh();
      return;
    }
    navigate(SECTION_PATHS[target]);
  };

  const handleSignInAgain = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <PortalLayout activeSection={config.id} onSelectSection={handleSelectSection}>
      <div className="section-header">
        <div>
          <h2>{config.title}</h2>
          <p>{config.description}</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => navigate(SECTION_PATHS.overview)}
          >
            ← Overview
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={onRefresh}
            disabled={loading}
          >
            {loading ? "Updating..." : "Refresh"}
          </button>
        </div>
      </div>

      {isInitialLoading && (
        <div className="access-card">
          <p className="access-message">Verifying access with server...</p>
        </div>
      )}

      {result && result.ok && children}

      {result && !result.ok && result.status === 403 && (
        <section className="access-card denied">
          <div className="access-head">
            <div className="access-icon" aria-hidden="true">🔒</div>
            <div>
              <h3 className="access-title">Access Denied (403 Forbidden)</h3>
              <p className="access-message">
                Your current role (<strong>{currentRole}</strong>) does not have
                permission to open {config.title}. Required:{" "}
                <strong>{config.requiredLabel}</strong>. This attempt has been
                recorded in the security audit log.
              </p>
            </div>
          </div>
        </section>
      )}

      {result && !result.ok && result.status === 401 && (
        <section className="access-card unauthorized">
          <div className="access-head">
            <div className="access-icon" aria-hidden="true">⚠️</div>
            <div>
              <h3 className="access-title">Session Expired (401 Unauthorized)</h3>
              <p className="access-message">{result.message}</p>
              <div style={{ marginTop: 14 }}>
                <button
                  type="button"
                  className="btn-primary btn-inline"
                  onClick={handleSignInAgain}
                >
                  Sign in again
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {result && !result.ok && result.status !== 403 && result.status !== 401 && (
        <section className="access-card denied">
          <div className="access-head">
            <div className="access-icon" aria-hidden="true">❌</div>
            <div>
              <h3 className="access-title">Request Failed</h3>
              <p className="access-message">{result.message}</p>
            </div>
          </div>
        </section>
      )}

      {result && (
        <section className="tech-card">
          <button
            type="button"
            className="tech-toggle"
            onClick={() => setShowTech((prev) => !prev)}
          >
            <span>
              {showTech ? "Hide" : "Show"} Technical API Response (
              {result.requestUrl} · HTTP {result.status || "ERR"})
            </span>
            <span>{showTech ? "▲" : "▼"}</span>
          </button>
          {showTech && (
            <pre className="tech-pre">
              {`GET ${result.requestUrl}\nStatus: HTTP ${result.status || "Network Error"}\n\n${JSON.stringify(result.raw, null, 2)}`}
            </pre>
          )}
        </section>
      )}

      {modals}

      {toast && (
        <div className={`toast ${toast.type}`} role="status" aria-live="polite">
          {toast.text}
        </div>
      )}
    </PortalLayout>
  );
}
