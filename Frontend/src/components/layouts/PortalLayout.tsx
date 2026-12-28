import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { PortalService } from "../../services/PortalService";
import type {
  NotificationCategory,
  NotificationItem,
  Role,
} from "../../types/auth";
import {
  NOTIFICATIONS_UPDATED_EVENT,
  notifyNotificationsUpdated,
} from "../../utils/alerts";
import { getRoleBadgeClass } from "../../utils/constants";

export type PortalSection =
  | "overview"
  | "profile"
  | "notifications"
  | "admin"
  | "audit";

interface NavItemConfig {
  id: PortalSection;
  label: string;
  icon: string;
  allowedRoles: Role[];
  lockLabel?: string;
}

const NAV_ITEMS: NavItemConfig[] = [
  {
    id: "overview",
    label: "Overview",
    icon: "🏠",
    allowedRoles: ["USER", "ADMIN", "SUPERADMIN"],
  },
  {
    id: "profile",
    label: "My Profile",
    icon: "👤",
    allowedRoles: ["USER", "ADMIN", "SUPERADMIN"],
  },
  {
    id: "notifications",
    label: "Notifications",
    icon: "🔔",
    allowedRoles: ["ADMIN", "SUPERADMIN"],
  },
  {
    id: "admin",
    label: "Admin Dashboard",
    icon: "🛠️",
    allowedRoles: ["ADMIN", "SUPERADMIN"],
    lockLabel: "ADMIN+",
  },
  {
    id: "audit",
    label: "Audit Logs",
    icon: "🛡️",
    allowedRoles: ["SUPERADMIN"],
    lockLabel: "SUPERADMIN",
  },
];

function getCategoryBadge(category: NotificationCategory) {
  if (category === "ESCALATION_REPORT") return { label: "REPORT", cls: "warn" };
  if (category === "REPORT_DECISION") return { label: "DECISION", cls: "success" };
  return { label: "ALERT", cls: "danger" };
}

interface PortalLayoutProps {
  children: ReactNode;
  activeSection?: PortalSection | null;
  onSelectSection: (section: PortalSection) => void;
}

export function PortalLayout({
  children,
  activeSection,
  onSelectSection,
}: PortalLayoutProps) {
  const { username, role, logout } = useAuth();
  const navigate = useNavigate();

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem("rbp_theme") === "dark";
    } catch {
      return false;
    }
  });
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [bellPulse, setBellPulse] = useState(false);
  const [liveToast, setLiveToast] = useState<NotificationItem | null>(null);
  const knownIdsRef = useRef<Set<number> | null>(null);
  const alertsWrapRef = useRef<HTMLDivElement>(null);

  const currentRole: Role = role ?? "USER";
  const canSeeAlerts = currentRole === "ADMIN" || currentRole === "SUPERADMIN";
  const initial = (username?.[0] ?? "M").toUpperCase();

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", darkMode ? "dark" : "light");
    try {
      localStorage.setItem("rbp_theme", darkMode ? "dark" : "light");
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    if (!alertsOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (alertsWrapRef.current && !alertsWrapRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAlertsOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [alertsOpen]);

  useEffect(() => {
    if (!canSeeAlerts) return;
    let active = true;

    const loadNotifications = async () => {
      try {
        const res = await PortalService.getNotifications("ALL", false);
        if (!active || !res.success || !res.data) return;

        const nextItems = res.data.notifications;
        const nextIds = new Set(nextItems.map((n) => n.id));

        if (knownIdsRef.current !== null) {
          const newest = nextItems.find(
            (n) => !knownIdsRef.current!.has(n.id) && !n.read
          );
          if (newest) {
            setBellPulse(true);
            setLiveToast(newest);
            window.setTimeout(() => setBellPulse(false), 750);
            window.setTimeout(() => {
              setLiveToast((prev) => (prev?.id === newest.id ? null : prev));
            }, 4800);
          }
        }
        knownIdsRef.current = nextIds;

        setItems(nextItems);
        setUnreadCount(res.data.unreadCount);
      } catch {
        // Ignore transient poll errors
      }
    };

    void loadNotifications();
    const timer = window.setInterval(() => void loadNotifications(), 6000);
    const onUpdated = () => void loadNotifications();
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdated);

    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdated);
    };
  }, [canSeeAlerts, activeSection]);

  const latestFive = items.slice(0, 5);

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

  const handleOpenNotification = async (item: NotificationItem) => {
    setAlertsOpen(false);
    setLiveToast(null);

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

    if (item.linkUrl) {
      navigate(item.linkUrl);
    } else {
      navigate("/notifications");
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="portal-shell">
      <aside className="sidebar">
        <div className="brand-mark">
          <span className="brand-mark-icon">🔐</span>
          <span>RoleBasePortal</span>
        </div>

        <div className="sidebar-section-label">Workspace</div>

        {NAV_ITEMS.filter(
          (item) => item.id !== "notifications" || canSeeAlerts
        ).map((item) => {
          const isAllowed = item.allowedRoles.includes(currentRole);
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${isActive ? "active" : ""}`}
              onClick={() => onSelectSection(item.id)}
            >
              <span className="nav-item-label">
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </span>
              {item.id === "notifications" && unreadCount > 0 && (
                <span className="nav-unread-badge">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
              {!isAllowed && item.lockLabel && (
                <span className="nav-lock">🔒 {item.lockLabel}</span>
              )}
            </button>
          );
        })}

        <div className="sidebar-footer">
          Signed in as <strong>{username ?? "Member"}</strong>.
          <br />
          Locked items can still be clicked to preview 403 access control.
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <span className={`badge ${getRoleBadgeClass(role)}`}>
              {currentRole}
            </span>
          </div>
          <div className="topbar-right">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              title={darkMode ? "Light mode" : "Dark mode"}
            >
              {darkMode ? "☀️" : "🌙"}
            </button>

            {canSeeAlerts && (
              <div className="alerts-wrap" ref={alertsWrapRef}>
                <button
                  type="button"
                  className={`icon-btn ${bellPulse ? "bell-pulse" : ""}`}
                  onClick={() => setAlertsOpen((prev) => !prev)}
                  aria-label="Notifications"
                  aria-expanded={alertsOpen}
                  title="Notifications"
                >
                  🔔
                  {unreadCount > 0 && (
                    <span className="alert-dot">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </button>

                {alertsOpen && (
                  <div className="alerts-dropdown" role="menu">
                    <div className="alerts-head">
                      <div>
                        <strong>Notifications</strong>
                        <span className="alerts-sub">
                          {unreadCount} unread · latest 5
                        </span>
                      </div>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          className="alerts-mark-btn"
                          onClick={() => void handleMarkAllRead()}
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="alerts-list">
                      {latestFive.length === 0 ? (
                        <div className="alerts-empty">No notifications yet.</div>
                      ) : (
                        latestFive.map((item) => {
                          const badge = getCategoryBadge(item.category);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              className={`alert-row ${!item.read ? "unread" : ""}`}
                              onClick={() => void handleOpenNotification(item)}
                            >
                              <div className="alert-row-top">
                                <span className={`action-badge ${badge.cls}`}>
                                  {badge.label}
                                </span>
                                <span className="alert-time">
                                  {!item.read && <i className="unread-pip" />}
                                  {new Date(item.createdAt).toLocaleTimeString()}
                                </span>
                              </div>
                              <div className="alert-actor">{item.title}</div>
                              <div className="alert-detail">{item.message}</div>
                            </button>
                          );
                        })
                      )}
                    </div>
                    <div className="alerts-footer">
                      <button
                        type="button"
                        className="alerts-view-all"
                        onClick={() => {
                          setAlertsOpen(false);
                          navigate("/notifications");
                        }}
                      >
                        View all notifications →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <span className="avatar-circle" aria-hidden="true">
              {initial}
            </span>
            <span className="topbar-username">{username ?? "Member"}</span>
            <button className="btn-ghost" type="button" onClick={handleLogout}>
              Sign out
            </button>
          </div>
        </header>

        <nav className="mobile-nav" aria-label="Portal sections">
          {NAV_ITEMS.filter(
            (item) => item.id !== "notifications" || canSeeAlerts
          ).map((item) => {
            const isAllowed = item.allowedRoles.includes(currentRole);
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${isActive ? "active" : ""}`}
                onClick={() => onSelectSection(item.id)}
              >
                {item.icon} {item.label}{" "}
                {item.id === "notifications" && unreadCount > 0
                  ? `(${unreadCount})`
                  : ""}
                {!isAllowed ? " 🔒" : ""}
              </button>
            );
          })}
        </nav>

        <main className="content">{children}</main>
      </div>

      {liveToast && (
        <button
          type="button"
          className="noti-toast"
          onClick={() => void handleOpenNotification(liveToast)}
        >
          <div className="noti-toast-title">🔔 {liveToast.title}</div>
          <div className="noti-toast-msg">{liveToast.message}</div>
        </button>
      )}
    </div>
  );
}
