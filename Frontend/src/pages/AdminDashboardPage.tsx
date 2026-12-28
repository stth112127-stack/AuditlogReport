import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { httpClient } from "../services/api";
import { PortalService } from "../services/PortalService";
import { Pagination } from "../components/Pagination";
import { SecurityCharts } from "../components/SecurityCharts";
import {
  type ApiResult,
  SectionResultShell,
  toErrorApiResult,
} from "../components/SectionResultShell";
import { notifyNotificationsUpdated } from "../utils/alerts";
import { getRoleBadgeClass } from "../utils/constants";
import { formatTimestamp, SECTIONS } from "../utils/format";
import { playClickSound } from "../utils/sound";
import type {
  AnalyticsData,
  APIResponse,
  Role,
  SecurityReport,
  UserSummary,
} from "../types/auth";

const ADMIN_CONFIG = SECTIONS.find((s) => s.id === "admin")!;

export function AdminDashboardPage() {
  const { email, role } = useAuth();
  const currentRole: Role = role ?? "USER";
  const isSuperAdmin = currentRole === "SUPERADMIN";

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ApiResult | null>(null);
  const requestIdRef = useRef(0);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [userSearch, setUserSearch] = useState("");
  const [userSearchApplied, setUserSearchApplied] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<"ALL" | Role>("ALL");
  const [userPage, setUserPage] = useState(0);
  const [userSize, setUserSize] = useState(5);

  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [myReports, setMyReports] = useState<SecurityReport[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<UserSummary | null>(null);

  const [requestTarget, setRequestTarget] = useState<UserSummary | null>(null);
  const [requestType, setRequestType] = useState<"ROLE_UPGRADE" | "DELETE_USER">(
    "ROLE_UPGRADE"
  );
  const [requestNote, setRequestNote] = useState("");
  const [requestSending, setRequestSending] = useState(false);

  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const showToast = (type: "ok" | "err", text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  };

  const loadDashboard = useCallback(
    async (overrides?: {
      userQ?: string;
      userRole?: "ALL" | Role;
      uPage?: number;
      uSize?: number;
    }) => {
      const q = overrides?.userQ ?? userSearchApplied;
      const r = overrides?.userRole ?? userRoleFilter;
      const p = overrides?.uPage ?? userPage;
      const s = overrides?.uSize ?? userSize;

      const params = new URLSearchParams();
      params.set("page", String(p));
      params.set("size", String(s));
      if (q.trim()) params.set("q", q.trim());
      if (r !== "ALL") params.set("role", r);

      const requestUrl = `${ADMIN_CONFIG.endpoint}?${params.toString()}`;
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

        void PortalService.getAnalytics()
          .then((a) => a.success && a.data && setAnalytics(a.data))
          .catch(() => {});
        void PortalService.getMyReports()
          .then((rep) => rep.success && rep.data && setMyReports(rep.data))
          .catch(() => {});
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        setResult(toErrorApiResult(err, requestUrl));
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [userSearchApplied, userRoleFilter, userPage, userSize]
  );

  useEffect(() => {
    void loadDashboard({ uPage: 0, uSize: 5, userQ: "", userRole: "ALL" });
    return () => {
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
    };
    // Initial load only; filter/page handlers call loadDashboard directly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUserSearchChange = (value: string) => {
    setUserSearch(value);
    setUserPage(0);
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }
    searchDebounceRef.current = setTimeout(() => {
      const q = value.trim();
      setUserSearchApplied(q);
      void loadDashboard({ userQ: q, uPage: 0 });
    }, 250);
  };

  const handleUserRoleChange = (nextRole: "ALL" | Role) => {
    setUserRoleFilter(nextRole);
    setUserPage(0);
    void loadDashboard({ userRole: nextRole, uPage: 0 });
  };

  const handleClearUserFilters = () => {
    playClickSound();
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    setUserSearch("");
    setUserSearchApplied("");
    setUserRoleFilter("ALL");
    setUserPage(0);
    void loadDashboard({ userQ: "", userRole: "ALL", uPage: 0 });
  };

  const handleUpdateRole = async (userId: number, nextRole: Role) => {
    try {
      const res = await PortalService.updateUserRole(userId, nextRole);
      if (res.success) {
        showToast("ok", res.message);
        await loadDashboard();
      }
    } catch (err) {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.message
          ? err.response.data.message
          : "Could not update role.";
      showToast("err", msg);
    }
  };

  const handleToggleStatus = async (user: UserSummary) => {
    try {
      const res = await PortalService.adminUpdateUserStatus(
        user.id,
        !user.enabled
      );
      if (res.success) {
        showToast("ok", res.message);
        await loadDashboard();
      }
    } catch (err) {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.message
          ? err.response.data.message
          : "Could not update account status.";
      showToast("err", msg);
    }
  };

  const handleToggleUserTwoFactor = async (user: UserSummary) => {
    playClickSound();
    try {
      const res = await PortalService.updateUserTwoFactor(
        user.id,
        !user.twoFactorEnabled
      );
      if (res.success) {
        showToast("ok", res.message);
        await loadDashboard();
      }
    } catch (err) {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.message
          ? err.response.data.message
          : "Could not update user 2FA.";
      showToast("err", msg);
    }
  };

  const handleDeleteUser = (user: UserSummary) => {
    playClickSound();
    setDeleteTarget(user);
  };

  const confirmDeleteUser = async () => {
    if (!deleteTarget) return;
    playClickSound();
    const target = deleteTarget;
    setDeleteTarget(null);
    try {
      const res = await PortalService.deleteUser(target.id);
      if (res.success) {
        showToast("ok", `Deleted ${target.email}.`);
        await loadDashboard();
      }
    } catch (err) {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.message
          ? err.response.data.message
          : "Could not delete account.";
      showToast("err", msg);
    }
  };

  const handleOpenAdminRequest = (user: UserSummary) => {
    playClickSound();
    setRequestTarget(user);
    setRequestType("ROLE_UPGRADE");
    setRequestNote("");
  };

  const handleSubmitAdminRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (!requestTarget) return;
    playClickSound();
    const trimmed = requestNote.trim();
    if (trimmed.length < 4) {
      showToast("err", "Please enter a brief reason (at least 4 characters).");
      return;
    }
    setRequestSending(true);
    try {
      const res = await PortalService.createReport({
        type: requestType,
        targetUserId: requestTarget.id,
        targetEmail: requestTarget.email,
        requestedRole: requestType === "ROLE_UPGRADE" ? "ADMIN" : undefined,
        note: trimmed,
      });
      if (res.success) {
        showToast("ok", "Request submitted to SUPERADMIN.");
        setRequestTarget(null);
        setRequestNote("");
        notifyNotificationsUpdated();
        const updated = await PortalService.getMyReports();
        if (updated.success && updated.data) setMyReports(updated.data);
      }
    } catch (err) {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.message
          ? err.response.data.message
          : "Could not submit request.";
      showToast("err", msg);
    } finally {
      setRequestSending(false);
    }
  };

  const users = (
    Array.isArray(result?.payload?.users) ? result.payload.users : []
  ) as UserSummary[];
  const totalUsers = Number(result?.payload?.totalUsers ?? users.length);
  const activeUsers = Number(result?.payload?.activeUsers ?? 0);
  const adminCount = Number(result?.payload?.adminCount ?? 0);
  const superAdminCount = Number(result?.payload?.superAdminCount ?? 0);
  const totalElements = Number(result?.payload?.totalElements ?? users.length);
  const totalPages = Number(result?.payload?.totalPages ?? 1);
  const currentPage = Number(result?.payload?.page ?? userPage);
  const currentSize = Number(result?.payload?.size ?? userSize);

  return (
    <SectionResultShell
      config={ADMIN_CONFIG}
      result={result}
      loading={loading}
      onRefresh={() => void loadDashboard()}
      toast={toast}
      modals={
        <>
          {deleteTarget && (
            <div
              className="modal-backdrop"
              role="dialog"
              aria-modal="true"
              aria-label="Confirm delete user"
            >
              <div className="modal-card">
                <h3>Delete User Account</h3>
                <p>
                  Are you sure you want to permanently delete{" "}
                  <strong>{deleteTarget.email}</strong>? This action cannot be
                  undone.
                </p>
                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setDeleteTarget(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn-danger-ghost"
                    onClick={confirmDeleteUser}
                  >
                    Delete Account
                  </button>
                </div>
              </div>
            </div>
          )}

          {requestTarget && (
            <div
              className="modal-backdrop"
              role="dialog"
              aria-modal="true"
              aria-label="Submit request to SUPERADMIN"
              onClick={() => setRequestTarget(null)}
            >
              <form
                className="modal-card"
                onClick={(e) => e.stopPropagation()}
                onSubmit={handleSubmitAdminRequest}
              >
                <h3>Request SUPERADMIN Approval</h3>
                <p>
                  Submit an action request for{" "}
                  <strong>{requestTarget.email}</strong>.
                </p>

                <div className="field">
                  <label htmlFor="req-type">Request Type</label>
                  <select
                    id="req-type"
                    className="filter-select"
                    style={{ width: "100%" }}
                    value={requestType}
                    onChange={(e) =>
                      setRequestType(
                        e.target.value as "ROLE_UPGRADE" | "DELETE_USER"
                      )
                    }
                  >
                    <option value="ROLE_UPGRADE">Promote to ADMIN</option>
                    <option value="DELETE_USER">Delete Account</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="req-note">Reason / Note</label>
                  <input
                    id="req-note"
                    type="text"
                    maxLength={300}
                    placeholder="Explain why SUPERADMIN should approve this..."
                    value={requestNote}
                    onChange={(e) => setRequestNote(e.target.value)}
                    required
                  />
                </div>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setRequestTarget(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-primary btn-inline"
                    disabled={requestSending}
                  >
                    {requestSending ? "Submitting..." : "Submit Request"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </>
      }
    >
      <section className="grid-3">
        <div className="card">
          <div className="card-label">Total Users</div>
          <div className="card-value">{totalUsers}</div>
          <div className="card-hint">{activeUsers} active accounts</div>
        </div>
        <div className="card">
          <div className="card-label">Admins</div>
          <div className="card-value">{adminCount}</div>
          <div className="card-hint">Can view User Management</div>
        </div>
        <div className="card">
          <div className="card-label">SuperAdmins</div>
          <div className="card-value">{superAdminCount}</div>
          <div className="card-hint">Can manage roles &amp; audit logs</div>
        </div>
      </section>

      {analytics && <SecurityCharts data={analytics} />}

      <section className="card" style={{ marginBottom: 16 }}>
        <h3 className="card-title">User Management</h3>
        <p className="card-subtitle">
          {isSuperAdmin
            ? "As SUPERADMIN, you can change roles, enforce 2FA, disable/enable accounts, or remove users."
            : "As ADMIN, you can view all users and disable/enable USER accounts only."}
        </p>

        <div className="toolbar">
          <input
            type="text"
            className="search-input"
            placeholder="Type to search username or email..."
            value={userSearch}
            onChange={(e) => handleUserSearchChange(e.target.value)}
          />
          <select
            className="filter-select"
            value={userRoleFilter}
            onChange={(e) =>
              handleUserRoleChange(e.target.value as "ALL" | Role)
            }
          >
            <option value="ALL">All Roles</option>
            <option value="USER">USER</option>
            <option value="ADMIN">ADMIN</option>
            <option value="SUPERADMIN">SUPERADMIN</option>
          </select>
          {(userSearch || userRoleFilter !== "ALL") && (
            <button
              type="button"
              className="btn-ghost"
              onClick={handleClearUserFilters}
            >
              Clear
            </button>
          )}
        </div>

        <div className="table-wrap table-scroll">
          <table className="perm-table table-compact">
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>2FA</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody className={loading ? "is-updating" : ""}>
              {users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="empty-cell">
                    No matching users found.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf =
                    u.email.toLowerCase() === (email ?? "").toLowerCase();
                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="perm-name">
                          {u.username} {isSelf ? "(You)" : ""}
                        </div>
                        <div className="perm-desc">{u.email}</div>
                      </td>
                      <td>
                        {isSuperAdmin ? (
                          <select
                            className="role-select"
                            value={u.role}
                            disabled={isSelf}
                            onChange={(e) =>
                              handleUpdateRole(u.id, e.target.value as Role)
                            }
                          >
                            <option value="USER">USER</option>
                            <option value="ADMIN">ADMIN</option>
                            <option value="SUPERADMIN">SUPERADMIN</option>
                          </select>
                        ) : (
                          <span className={`badge ${getRoleBadgeClass(u.role)}`}>
                            {u.role}
                          </span>
                        )}
                      </td>
                      <td>
                        <span
                          className={`status-pill ${
                            u.twoFactorEnabled ? "allowed" : "locked"
                          }`}
                        >
                          {u.twoFactorEnabled ? "2FA ON" : "2FA OFF"}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`status-pill ${
                            u.enabled ? "allowed" : "locked"
                          }`}
                        >
                          {u.enabled ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn-ghost btn-sm"
                            disabled={
                              isSelf || (!isSuperAdmin && u.role !== "USER")
                            }
                            title={
                              isSelf
                                ? "Cannot disable your own account"
                                : !isSuperAdmin && u.role !== "USER"
                                ? "ADMIN can only manage USER accounts"
                                : undefined
                            }
                            onClick={() => handleToggleStatus(u)}
                          >
                            {u.enabled ? "Disable" : "Enable"}
                          </button>
                          {!isSuperAdmin && u.role === "USER" && (
                            <button
                              type="button"
                              className="btn-ghost btn-sm"
                              onClick={() => handleOpenAdminRequest(u)}
                            >
                              Request
                            </button>
                          )}
                          {isSuperAdmin && (
                            <>
                              <button
                                type="button"
                                className="btn-ghost btn-sm"
                                onClick={() => handleToggleUserTwoFactor(u)}
                              >
                                {u.twoFactorEnabled
                                  ? "Reset 2FA"
                                  : "Require 2FA"}
                              </button>
                              <button
                                type="button"
                                className="btn-danger-ghost"
                                disabled={isSelf}
                                onClick={() => handleDeleteUser(u)}
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={currentPage}
          size={currentSize}
          totalElements={totalElements}
          totalPages={totalPages}
          pageSizeOptions={[5, 10, 20]}
          disabled={loading}
          onPageChange={(nextPage) => {
            setUserPage(nextPage);
            void loadDashboard({ uPage: nextPage });
          }}
          onSizeChange={(nextSize) => {
            setUserSize(nextSize);
            setUserPage(0);
            void loadDashboard({ uPage: 0, uSize: nextSize });
          }}
        />
      </section>

      {!isSuperAdmin && (
        <section className="card" style={{ marginBottom: 16 }}>
          <h3 className="card-title">My Submitted Reports &amp; Requests</h3>
          <p className="card-subtitle">
            Track escalations and approval requests sent to SUPERADMIN.
          </p>
          <div className="table-wrap table-scroll">
            <table className="perm-table table-compact">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Target</th>
                  <th>Note</th>
                  <th>Status</th>
                  <th>Submitted</th>
                </tr>
              </thead>
              <tbody>
                {myReports.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="empty-cell">
                      You have not submitted any reports or requests yet.
                    </td>
                  </tr>
                ) : (
                  myReports.map((rep) => (
                    <tr key={rep.id}>
                      <td>
                        <span className="action-badge info">{rep.type}</span>
                      </td>
                      <td className="perm-name">{rep.targetEmail ?? "—"}</td>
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
                      <td className="perm-desc" style={{ whiteSpace: "nowrap" }}>
                        {formatTimestamp(rep.createdAt)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </SectionResultShell>
  );
}
