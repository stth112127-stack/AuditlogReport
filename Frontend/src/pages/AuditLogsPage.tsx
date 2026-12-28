import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { httpClient } from "../services/api";
import { PortalService } from "../services/PortalService";
import { Pagination } from "../components/Pagination";
import { downloadAuditReport } from "../services/ReportService";
import {
  type ApiResult,
  SectionResultShell,
  toErrorApiResult,
} from "../components/SectionResultShell";
import { notifyNotificationsUpdated } from "../utils/alerts";
import {
  formatTimestamp,
  getActionBadgeClass,
  SECTIONS,
} from "../utils/format";
import { playClickSound } from "../utils/sound";
import type {
  APIResponse,
  AuditLog,
  SecurityReport,
  UserSession,
} from "../types/auth";

const AUDIT_CONFIG = SECTIONS.find((s) => s.id === "audit")!;

type TimePeriod = "all" | "today" | "7d" | "30d" | "custom";

function toLocalDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getPeriodDates(period: TimePeriod): { from: string; to: string } {
  const today = new Date();
  const toStr = toLocalDateStr(today);
  if (period === "today") {
    return { from: toStr, to: toStr };
  }
  if (period === "7d") {
    const start = new Date(today);
    start.setDate(today.getDate() - 6);
    return { from: toLocalDateStr(start), to: toStr };
  }
  if (period === "30d") {
    const start = new Date(today);
    start.setDate(today.getDate() - 29);
    return { from: toLocalDateStr(start), to: toStr };
  }
  return { from: "", to: "" };
}

export function AuditLogsPage() {
  const { email } = useAuth();
  const location = useLocation();

  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [result, setResult] = useState<ApiResult | null>(null);
  const requestIdRef = useRef(0);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [auditFilter, setAuditFilter] = useState("ALL");
  const [auditActorInput, setAuditActorInput] = useState("");
  const [auditActorApplied, setAuditActorApplied] = useState("");
  const [auditPeriod, setAuditPeriod] = useState<TimePeriod>("all");
  const [auditFrom, setAuditFrom] = useState("");
  const [auditTo, setAuditTo] = useState("");
  const [auditPage, setAuditPage] = useState(0);
  const [auditSize, setAuditSize] = useState(10);

  const [allSessions, setAllSessions] = useState<UserSession[]>([]);
  const [forceLogoutTarget, setForceLogoutTarget] =
    useState<UserSession | null>(null);

  const [allReports, setAllReports] = useState<SecurityReport[]>([]);
  const [pendingReportsCount, setPendingReportsCount] = useState(0);
  const [reportTab, setReportTab] = useState<"PENDING" | "HISTORY">("PENDING");
  const [reportPage, setReportPage] = useState(0);
  const [reportTotalElements, setReportTotalElements] = useState(0);
  const [reportTotalPages, setReportTotalPages] = useState(1);

  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const showToast = (type: "ok" | "err", text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  };

  const loadReports = useCallback(
    async (tab: "PENDING" | "HISTORY" = reportTab, page = reportPage) => {
      try {
        const r = await PortalService.getAllReports(tab, page, 10);
        if (r.success && r.data) {
          setAllReports(r.data.reports);
          setPendingReportsCount(r.data.pendingCount);
          setReportPage(r.data.page);
          setReportTotalElements(r.data.totalElements);
          setReportTotalPages(r.data.totalPages);
        }
      } catch {
        // Ignore
      }
    },
    [reportTab, reportPage]
  );

  const loadAudit = useCallback(
    async (overrides?: {
      auditQ?: string;
      auditAction?: string;
      from?: string;
      to?: string;
      aPage?: number;
      aSize?: number;
    }) => {
      const q = overrides?.auditQ ?? auditActorApplied;
      const act = overrides?.auditAction ?? auditFilter;
      const f = overrides?.from ?? auditFrom;
      const t = overrides?.to ?? auditTo;
      const p = overrides?.aPage ?? auditPage;
      const s = overrides?.aSize ?? auditSize;

      const params = new URLSearchParams();
      params.set("page", String(p));
      params.set("size", String(s));
      if (q.trim()) params.set("q", q.trim());
      if (act !== "ALL") params.set("action", act);
      if (f) params.set("from", f);
      if (t) params.set("to", t);

      const requestUrl = `${AUDIT_CONFIG.endpoint}?${params.toString()}`;
      const reqId = ++requestIdRef.current;
      setLoading(true);

      try {
        const res = await httpClient.get<APIResponse<Record<string, unknown>>>(
          requestUrl
        );
        if (reqId !== requestIdRef.current) return;
        setResult({
          status: res.status,
          ok: true,
          message: res.data?.message ?? "Access granted.",
          requestUrl,
          payload: res.data?.data ?? null,
          raw: res.data,
        });

        void PortalService.getAllSessions()
          .then((sess) => sess.success && sess.data && setAllSessions(sess.data))
          .catch(() => {});
        void loadReports(reportTab, reportPage);
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        setResult(toErrorApiResult(err, requestUrl));
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [
      auditActorApplied,
      auditFilter,
      auditFrom,
      auditTo,
      auditPage,
      auditSize,
      loadReports,
      reportTab,
      reportPage,
    ]
  );

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const qParam = params.get("q") ?? "";
    const actionParam = params.get("action") ?? "ALL";
    setAuditActorInput(qParam);
    setAuditActorApplied(qParam);
    setAuditFilter(actionParam || "ALL");
    setAuditPage(0);
    void loadAudit({
      auditQ: qParam,
      auditAction: actionParam || "ALL",
      aPage: 0,
    });
    // Re-sync when deep-link query params change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search]);

  useEffect(() => {
    return () => {
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
    };
  }, []);

  const handlePeriodClick = (period: TimePeriod) => {
    playClickSound();
    setAuditPeriod(period);
    if (period === "custom") return;

    const { from, to } = getPeriodDates(period);
    setAuditFrom(from);
    setAuditTo(to);
    setAuditPage(0);
    void loadAudit({ from, to, aPage: 0 });
  };

  const handleAuditSearchChange = (value: string) => {
    setAuditActorInput(value);
    setAuditPage(0);
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }
    searchDebounceRef.current = setTimeout(() => {
      const q = value.trim();
      setAuditActorApplied(q);
      void loadAudit({ auditQ: q, from: auditFrom, to: auditTo, aPage: 0 });
    }, 250);
  };

  const handleActionChange = (nextAction: string) => {
    setAuditFilter(nextAction);
    setAuditPage(0);
    void loadAudit({ auditAction: nextAction, aPage: 0 });
  };

  const handleApplyDateRange = () => {
    playClickSound();
    setAuditPeriod("custom");
    setAuditPage(0);
    void loadAudit({ from: auditFrom, to: auditTo, aPage: 0 });
  };

  const handleClearAuditFilters = () => {
    playClickSound();
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    setAuditPeriod("all");
    setAuditFrom("");
    setAuditTo("");
    setAuditFilter("ALL");
    setAuditActorInput("");
    setAuditActorApplied("");
    setAuditPage(0);
    void loadAudit({
      auditQ: "",
      auditAction: "ALL",
      from: "",
      to: "",
      aPage: 0,
    });
  };

  const handleDownloadReport = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      await downloadAuditReport();
      showToast("ok", "Audit report downloaded successfully.");
    } catch (error) {
      console.error("Audit report download failed:", error);
      showToast("err", "Failed to download audit report.");
    } finally {
      setDownloading(false);
    }
  };

  const handleResolveReport = async (
    reportId: number,
    action: "APPROVE" | "REJECT" | "RESOLVE"
  ) => {
    playClickSound();
    try {
      const res = await PortalService.resolveReport(reportId, action);
      if (res.success) {
        showToast("ok", res.message);
        notifyNotificationsUpdated();
        await loadReports(reportTab, reportPage);
        void loadAudit();
      }
    } catch (err) {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.message
          ? err.response.data.message
          : "Could not review report.";
      showToast("err", msg);
    }
  };

  const handleRevokeAnySession = (session: UserSession) => {
    playClickSound();
    setForceLogoutTarget(session);
  };

  const confirmForceLogout = async () => {
    if (!forceLogoutTarget) return;
    playClickSound();
    const target = forceLogoutTarget;
    setForceLogoutTarget(null);
    try {
      const res = await PortalService.revokeAnySession(target.id);
      if (res.success) {
        showToast("ok", `Force logged out ${target.userEmail}.`);
        const updated = await PortalService.getAllSessions();
        if (updated.success && updated.data) setAllSessions(updated.data);
      }
    } catch (err) {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.message
          ? err.response.data.message
          : "Could not revoke user session.";
      showToast("err", msg);
    }
  };

  const logs = (
    Array.isArray(result?.payload?.logs) ? result.payload.logs : []
  ) as AuditLog[];
  const actions = (
    Array.isArray(result?.payload?.actions) ? result.payload.actions : []
  ) as string[];
  const totalEvents = Number(result?.payload?.totalEvents ?? logs.length);
  const deniedCount = Number(result?.payload?.deniedCount ?? 0);
  const failedLoginCount = Number(result?.payload?.failedLoginCount ?? 0);
  const totalElements = Number(result?.payload?.totalElements ?? totalEvents);
  const totalPages = Number(result?.payload?.totalPages ?? 1);
  const currentPage = Number(result?.payload?.page ?? auditPage);
  const currentSize = Number(result?.payload?.size ?? auditSize);

  const periodLabel =
    auditPeriod === "today"
      ? "Today"
      : auditPeriod === "7d"
      ? "Last 7 days"
      : auditPeriod === "30d"
      ? "Last 30 days"
      : auditPeriod === "custom"
      ? "Custom date range"
      : "All time records";

  const hasActiveFilters =
    auditPeriod !== "all" ||
    auditFilter !== "ALL" ||
    Boolean(auditActorApplied) ||
    Boolean(auditFrom) ||
    Boolean(auditTo);

  return (
    <SectionResultShell
      config={AUDIT_CONFIG}
      result={result}
      loading={loading}
      onRefresh={() => void loadAudit()}
      toast={toast}
      modals={
        forceLogoutTarget ? (
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Confirm force logout"
            onClick={() => setForceLogoutTarget(null)}
          >
            <div className="modal-card" onClick={(e) => e.stopPropagation()}>
              <h3>Force Logout Device</h3>
              <p>
                Force logout <strong>{forceLogoutTarget.userEmail}</strong> on{" "}
                <strong>{forceLogoutTarget.deviceLabel}</strong> (
                <span className="mono">{forceLogoutTarget.ipAddress}</span>)?
                Their active session will be revoked immediately.
              </p>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setForceLogoutTarget(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-danger-ghost"
                  onClick={confirmForceLogout}
                >
                  Force Logout
                </button>
              </div>
            </div>
          </div>
        ) : null
      }
    >
      <section className="grid-3">
        <div className="card">
          <div className="card-label">Matching Events</div>
          <div className="card-value">{totalEvents}</div>
          <div className="card-hint">{periodLabel}</div>
        </div>
        <div className="card">
          <div className="card-label">403 Blocked Attempts</div>
          <div className="card-value">{deniedCount}</div>
          <div className="card-hint">Unauthorized role access</div>
        </div>
        <div className="card">
          <div className="card-label">Failed / Locked Logins</div>
          <div className="card-value">{failedLoginCount}</div>
          <div className="card-hint">Brute-force protection logs</div>
        </div>
      </section>

      <section className="card" style={{ marginBottom: 16 }}>
        <div className="twofa-row" style={{ marginBottom: 12 }}>
          <h3 className="card-title">Security Audit Logs</h3>
          <button
            type="button"
            className="btn-primary btn-inline"
            onClick={handleDownloadReport}
            disabled={downloading}
          >
            {downloading ? "Generating PDF..." : "Download PDF Report"}
          </button>
        </div>
        <p className="card-subtitle">
          Server-side paginated events persisted in MySQL (
          <span className="mono">audit_logs</span>).
        </p>

        <div className="period-chips" role="group" aria-label="Time period filter">
          {(
            [
              ["all", "All Time"],
              ["today", "Today"],
              ["7d", "Last 7 Days"],
              ["30d", "Last 30 Days"],
              ["custom", "Custom Range"],
            ] as [TimePeriod, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`period-chip ${auditPeriod === key ? "active" : ""}`}
              onClick={() => handlePeriodClick(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {auditPeriod === "custom" && (
          <div className="date-range-row">
            <label className="date-field">
              From
              <input
                type="date"
                className="date-input"
                value={auditFrom}
                onChange={(e) => setAuditFrom(e.target.value)}
              />
            </label>
            <label className="date-field">
              To
              <input
                type="date"
                className="date-input"
                value={auditTo}
                onChange={(e) => setAuditTo(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="btn-primary btn-inline"
              onClick={handleApplyDateRange}
            >
              Apply Dates
            </button>
          </div>
        )}

        <div className="toolbar">
          <input
            type="text"
            className="search-input"
            placeholder="Type actor email to filter (e.g. koko@...)..."
            value={auditActorInput}
            onChange={(e) => handleAuditSearchChange(e.target.value)}
          />
          <select
            className="filter-select"
            value={auditFilter}
            onChange={(e) => handleActionChange(e.target.value)}
          >
            <option value="ALL">All Actions</option>
            {actions.map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </select>
          {(hasActiveFilters || Boolean(auditActorInput)) && (
            <button
              type="button"
              className="btn-ghost"
              onClick={handleClearAuditFilters}
            >
              Clear
            </button>
          )}
          {loading && <span className="updating-hint">Updating…</span>}
        </div>

        <div className="table-wrap table-scroll">
          <table className="perm-table table-compact">
            <thead>
              <tr>
                <th>Time</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Status</th>
                <th>Device / IP</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody className={loading ? "is-updating" : ""}>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="empty-cell">
                    No audit events match your current filters.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id}>
                    <td className="perm-desc" style={{ whiteSpace: "nowrap" }}>
                      {formatTimestamp(log.createdAt)}
                    </td>
                    <td>
                      <div className="perm-name">{log.actorEmail}</div>
                      {log.target && <div className="perm-desc">{log.target}</div>}
                    </td>
                    <td>
                      <span
                        className={`action-badge ${getActionBadgeClass(
                          log.action,
                          log.statusCode
                        )}`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`status-pill ${
                          log.statusCode < 400 ? "allowed" : "locked"
                        }`}
                      >
                        {log.statusCode}
                      </span>
                    </td>
                    <td>
                      <div className="perm-desc">{log.userAgent ?? "—"}</div>
                      <div className="mono">{log.ipAddress ?? ""}</div>
                    </td>
                    <td className="perm-desc">{log.details ?? "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={currentPage}
          size={currentSize}
          totalElements={totalElements}
          totalPages={totalPages}
          pageSizeOptions={[10, 20, 50]}
          disabled={loading}
          onPageChange={(nextPage) => {
            setAuditPage(nextPage);
            void loadAudit({ aPage: nextPage });
          }}
          onSizeChange={(nextSize) => {
            setAuditSize(nextSize);
            setAuditPage(0);
            void loadAudit({ aPage: 0, aSize: nextSize });
          }}
        />
      </section>

      <section className="card" style={{ marginBottom: 16 }}>
        <div className="twofa-row" style={{ marginBottom: 12 }}>
          <div>
            <h3 className="card-title">Escalations &amp; Approval Requests</h3>
            <p className="card-subtitle" style={{ marginBottom: 0 }}>
              Resolved items automatically move from Pending into History.
            </p>
          </div>
          <div className="period-chips" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`period-chip ${reportTab === "PENDING" ? "active" : ""}`}
              onClick={() => {
                setReportTab("PENDING");
                setReportPage(0);
                void loadReports("PENDING", 0);
              }}
            >
              Pending ({pendingReportsCount})
            </button>
            <button
              type="button"
              className={`period-chip ${reportTab === "HISTORY" ? "active" : ""}`}
              onClick={() => {
                setReportTab("HISTORY");
                setReportPage(0);
                void loadReports("HISTORY", 0);
              }}
            >
              History
            </button>
          </div>
        </div>

        <div className="table-wrap table-scroll">
          <table className="perm-table table-compact">
            <thead>
              <tr>
                <th>Type</th>
                <th>From / Target</th>
                <th>Note</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {allReports.length === 0 ? (
                <tr>
                  <td colSpan={5} className="empty-cell">
                    {reportTab === "PENDING"
                      ? "All caught up! No pending escalations or requests."
                      : "No reviewed report history yet."}
                  </td>
                </tr>
              ) : (
                allReports.map((rep) => (
                  <tr key={rep.id}>
                    <td>
                      <span
                        className={`action-badge ${
                          rep.type === "DELETE_USER"
                            ? "danger"
                            : rep.type === "ROLE_UPGRADE"
                            ? "info"
                            : "warn"
                        }`}
                      >
                        {rep.type}
                      </span>
                    </td>
                    <td>
                      <div className="perm-name">{rep.targetEmail ?? "—"}</div>
                      <div className="perm-desc">By: {rep.reporterEmail}</div>
                    </td>
                    <td className="perm-desc">{rep.note}</td>
                    <td>
                      <span
                        className={`status-pill ${
                          rep.status === "APPROVED" || rep.status === "RESOLVED"
                            ? "allowed"
                            : rep.status === "REJECTED"
                            ? "locked"
                            : ""
                        }`}
                      >
                        {rep.status}
                      </span>
                    </td>
                    <td>
                      {rep.status === "PENDING" ? (
                        <div className="row-actions">
                          {rep.type === "ALERT_REPORT" ? (
                            <button
                              type="button"
                              className="btn-primary btn-inline btn-sm"
                              onClick={() =>
                                handleResolveReport(rep.id, "RESOLVE")
                              }
                            >
                              Mark Resolved
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                className="btn-primary btn-inline btn-sm"
                                onClick={() =>
                                  handleResolveReport(rep.id, "APPROVE")
                                }
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                className="btn-danger-ghost"
                                onClick={() =>
                                  handleResolveReport(rep.id, "REJECT")
                                }
                              >
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      ) : (
                        <span className="perm-desc">
                          Reviewed by {rep.reviewedBy ?? "SUPERADMIN"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={reportPage}
          size={10}
          totalElements={reportTotalElements}
          totalPages={reportTotalPages}
          pageSizeOptions={[10]}
          onPageChange={(nextPage) => {
            setReportPage(nextPage);
            void loadReports(reportTab, nextPage);
          }}
          onSizeChange={() => {}}
        />
      </section>

      <section className="card" style={{ marginBottom: 16 }}>
        <h3 className="card-title">All Active Sessions</h3>
        <p className="card-subtitle">
          Revoke any suspicious device session across the portal immediately.
        </p>
        <div className="table-wrap table-scroll">
          <table className="perm-table table-compact">
            <thead>
              <tr>
                <th>Account</th>
                <th>Device</th>
                <th>IP Address</th>
                <th>Signed In</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {allSessions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="empty-cell">
                    No active user sessions.
                  </td>
                </tr>
              ) : (
                allSessions.map((s) => {
                  const isSelf =
                    s.userEmail.toLowerCase() === (email ?? "").toLowerCase();
                  return (
                    <tr key={s.id}>
                      <td className="perm-name">
                        {s.userEmail} {isSelf ? "(You)" : ""}
                      </td>
                      <td className="perm-desc">{s.deviceLabel}</td>
                      <td className="mono">{s.ipAddress}</td>
                      <td className="perm-desc">{formatTimestamp(s.createdAt)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn-danger-ghost"
                          disabled={isSelf}
                          title={
                            isSelf
                              ? "Use Sign out or My Profile to end your own session"
                              : "Force logout this session"
                          }
                          onClick={() => handleRevokeAnySession(s)}
                        >
                          Force Logout
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </SectionResultShell>
  );
}



0