import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { PortalLayout } from "../components/layouts/PortalLayout";
import { useAuth } from "../context/AuthContext";
import { PortalService } from "../services/PortalService";
import type {
  NotificationCategory,
  NotificationItem,
} from "../types/auth";
import {
  NOTIFICATIONS_UPDATED_EVENT,
  notifyNotificationsUpdated,
} from "../utils/alerts";
import { SECTION_PATHS } from "../utils/constants";

type TabKey = "ALL" | "SECURITY_ALERT" | "REPORTS";

function getCategoryBadge(category: NotificationCategory) {
  if (category === "ESCALATION_REPORT") return { label: "REPORT", cls: "warn" };
  if (category === "REPORT_DECISION") return { label: "DECISION", cls: "success" };
  return { label: "ALERT", cls: "danger" };
}

export function NotificationsPage() {
  const { role, email } = useAuth();
  const navigate = useNavigate();

  const currentRole = role ?? "USER";
  const canSeeAlerts = currentRole === "ADMIN" || currentRole === "SUPERADMIN";

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(canSeeAlerts);
  const [tab, setTab] = useState<TabKey>("ALL");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<NotificationItem | null>(null);
  const [reportNote, setReportNote] = useState("");
  const [reportSending, setReportSending] = useState(false);
  const [reportMsg, setReportMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [pendingAlertIds, setPendingAlertIds] = useState<Set<number>>(() => new Set());
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const showToast = (type: "ok" | "err", text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  };

  const loadNotifications = async () => {
    if (!canSeeAlerts) return;
    setLoading(true);
    try {
      const res = await PortalService.getNotifications("ALL", false);
      if (res.success && res.data) {
        setItems(res.data.notifications);
        setUnreadCount(res.data.unreadCount);
      }
      if (currentRole === "ADMIN") {
        const repRes = await PortalService.getMyReports();
        if (repRes.success && repRes.data) {
          const ids = repRes.data
            .filter((r) => r.status === "PENDING" && r.alertId != null)
            .map((r) => r.alertId as number);
          setPendingAlertIds(new Set(ids));
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadNotifications();
  }, [canSeeAlerts]);

  useEffect(() => {
    const sync = () => void loadNotifications();
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, sync);
    return () => window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, sync);
  }, [canSeeAlerts]);

  const q = search.trim().toLowerCase();
  const filtered = items.filter((n) => {
    if (unreadOnly && n.read) return false;
    if (tab === "SECURITY_ALERT" && n.category !== "SECURITY_ALERT") return false;
    if (
      tab === "REPORTS" &&
      n.category !== "ESCALATION_REPORT" &&
      n.category !== "REPORT_DECISION"
    ) {
      return false;
    }
    if (!q) return true;
    return (
      n.title.toLowerCase().includes(q) ||
      n.message.toLowerCase().includes(q) ||
      n.category.toLowerCase().includes(q)
    );
  });

  const alertCount = items.filter((n) => n.category === "SECURITY_ALERT").length;
  const reportCount = items.filter(
    (n) => n.category === "ESCALATION_REPORT" || n.category === "REPORT_DECISION"
  ).length;

  const handleMarkAllRead = async () => {
    try {
      await PortalService.markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
      notifyNotificationsUpdated();
    } catch {
      // Ignore
    }
  };

  const handleItemClick = async (item: NotificationItem) => {
    if (!item.read) {
      try {
        await PortalService.markNotificationRead(item.id);
        setItems((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
        notifyNotificationsUpdated();
      } catch {
        // Ignore
      }
    }
    setReportNote("");
    setReportMsg(null);
    setSelected(item);
  };

  const handleSubmitReport = async () => {
    if (!selected) return;
    const trimmed = reportNote.trim();
    if (trimmed.length < 4) {
      setReportMsg({ type: "err", text: "Please enter a brief note (at least 4 characters)." });
      return;
    }
    setReportSending(true);
    setReportMsg(null);
    try {
      const targetEmail = selected.title.includes(":")
        ? selected.title.split(":").slice(1).join(":").trim()
        : undefined;
      const res = await PortalService.createReport({
        type: "ALERT_REPORT",
        alertId: selected.id,
        targetEmail,
        note: trimmed,
      });
      if (res.success) {
        const reportedId = selected.id;
        setPendingAlertIds((prev) => {
          const next = new Set(prev);
          next.add(reportedId);
          return next;
        });
        setReportNote("");
        setReportMsg(null);
        setSelected(null);
        showToast("ok", "Reported to SUPERADMIN successfully.");
        notifyNotificationsUpdated();
      } else {
        setReportMsg({ type: "err", text: res.message || "Could not submit report." });
      }
    } catch (err) {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.message
          ? err.response.data.message
          : "Failed to submit report.";
      setReportMsg({ type: "err", text: msg });
    } finally {
      setReportSending(false);
    }
  };

  const selectedTargetEmail = selected?.title.includes(":")
    ? selected.title.split(":").slice(1).join(":").trim()
    : "";
  const isSelfAlert =
    selected?.category === "SECURITY_ALERT" &&
    selectedTargetEmail.toLowerCase() === (email ?? "").toLowerCase();

  return (
    <PortalLayout
      activeSection="notifications"
      onSelectSection={(sec) => navigate(SECTION_PATHS[sec])}
    >
      <div className="section-header">
        <div>
          <h2>Notifications</h2>
          <p>
            Separated inbox for security alerts, admin reports, and SUPERADMIN
            decisions — synced with MySQL.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => navigate("/overview")}
          >
            ← Overview
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => void loadNotifications()}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      {!canSeeAlerts ? (
        <section className="access-card denied">
          <div className="access-head">
            <div className="access-icon" aria-hidden="true">🔒</div>
            <div>
              <h3 className="access-title">Access Denied (403 Forbidden)</h3>
              <p className="access-message">
                Notifications are only available to <strong>ADMIN</strong> or{" "}
                <strong>SUPERADMIN</strong> accounts.
              </p>
            </div>
          </div>
        </section>
      ) : (
        <section className="card">
          <div className="twofa-row" style={{ marginBottom: 14 }}>
            <div className="period-chips" style={{ marginBottom: 0 }}>
              <button
                type="button"
                className={`period-chip ${tab === "ALL" ? "active" : ""}`}
                onClick={() => setTab("ALL")}
              >
                All ({items.length})
              </button>
              <button
                type="button"
                className={`period-chip ${tab === "SECURITY_ALERT" ? "active" : ""}`}
                onClick={() => setTab("SECURITY_ALERT")}
              >
                Security Alerts ({alertCount})
              </button>
              <button
                type="button"
                className={`period-chip ${tab === "REPORTS" ? "active" : ""}`}
                onClick={() => setTab("REPORTS")}
              >
                Reports &amp; Decisions ({reportCount})
              </button>
            </div>

            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button
                type="button"
                className={`period-chip ${unreadOnly ? "active" : ""}`}
                onClick={() => setUnreadOnly((prev) => !prev)}
              >
                Unread ({unreadCount})
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  className="btn-ghost btn-sm"
                  onClick={() => void handleMarkAllRead()}
                >
                  Mark all read
                </button>
              )}
            </div>
          </div>

          <div className="toolbar">
            <input
              type="text"
              className="search-input"
              placeholder="Search title, email, or message..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setSearch("")}
              >
                Clear
              </button>
            )}
          </div>

          <div className="notif-list">
            {loading && items.length === 0 ? (
              <div className="alerts-empty">Loading notifications...</div>
            ) : filtered.length === 0 ? (
              <div className="alerts-empty">
                {unreadOnly
                  ? "All caught up! No unread notifications."
                  : "No matching notifications found."}
              </div>
            ) : (
              filtered.map((item) => {
                const badge = getCategoryBadge(item.category);
                const alreadyReported =
                  currentRole === "ADMIN" &&
                  item.category === "SECURITY_ALERT" &&
                  pendingAlertIds.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`alert-row notif-row ${!item.read ? "unread" : ""}`}
                    onClick={() => void handleItemClick(item)}
                  >
                    <div className="alert-row-top">
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span className={`action-badge ${badge.cls}`}>
                          {badge.label}
                        </span>
                        <span className="alert-actor" style={{ marginTop: 0 }}>
                          {item.title}
                        </span>
                        {alreadyReported && (
                          <span className="status-pill allowed">✓ Already Reported</span>
                        )}
                      </span>
                      <span className="alert-time">
                        {!item.read && <i className="unread-pip" />}
                        {new Date(item.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="alert-detail" style={{ marginTop: 6 }}>
                      {item.message}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>
      )}

      {selected && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Notification Details"
          onClick={() => setSelected(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>{selected.title}</h3>
              <span className={`action-badge ${getCategoryBadge(selected.category).cls}`}>
                {getCategoryBadge(selected.category).label}
              </span>
            </div>

            <p style={{ marginBottom: 10 }}>{selected.message}</p>
            <p className="perm-desc" style={{ marginBottom: 14 }}>
              Received: {new Date(selected.createdAt).toLocaleString()}
            </p>

            {currentRole === "ADMIN" && selected.category === "SECURITY_ALERT" && (
              isSelfAlert ? (
                <div className="alert-error" style={{ marginBottom: 14 }}>
                  You cannot report your own account.
                </div>
              ) : pendingAlertIds.has(selected.id) ? (
                <div className="alert-success" style={{ marginBottom: 14 }}>
                  ✓ Already Reported — waiting for SUPERADMIN review.
                </div>
              ) : (
                <>
                  {reportMsg && (
                    <div className={reportMsg.type === "ok" ? "alert-success" : "alert-error"}>
                      {reportMsg.text}
                    </div>
                  )}
                  <div className="field" style={{ marginBottom: 14 }}>
                    <label htmlFor="notif-report-note">Escalate / Report to SUPERADMIN</label>
                    <input
                      id="notif-report-note"
                      type="text"
                      maxLength={300}
                      placeholder="e.g. Repeated 403 attempts from this IP, please review"
                      value={reportNote}
                      onChange={(e) => setReportNote(e.target.value)}
                    />
                  </div>
                </>
              )
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setSelected(null)}
              >
                Close
              </button>
              {currentRole === "ADMIN" &&
                selected.category === "SECURITY_ALERT" &&
                !isSelfAlert &&
                !pendingAlertIds.has(selected.id) && (
                  <button
                    type="button"
                    className="btn-primary btn-inline"
                    disabled={reportSending}
                    onClick={handleSubmitReport}
                  >
                    {reportSending ? "Sending..." : "Report to SUPERADMIN"}
                  </button>
                )}
              {selected.linkUrl && currentRole === "SUPERADMIN" && (
                <button
                  type="button"
                  className="btn-primary btn-inline"
                  onClick={() => {
                    const dest = selected.linkUrl!;
                    setSelected(null);
                    navigate(dest);
                  }}
                >
                  Open Related Logs
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div className={`toast ${toast.type}`} role="status" aria-live="polite">
          {toast.text}
        </div>
      )}
    </PortalLayout>
  );
}
