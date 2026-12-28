import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { httpClient } from "../services/api";
import { PortalService } from "../services/PortalService";
import { EyeIcon } from "../components/EyeIcon";
import {
  isPasswordAcceptable,
  PasswordStrength,
} from "../components/PasswordStrength";
import {
  type ApiResult,
  SectionResultShell,
  toErrorApiResult,
} from "../components/SectionResultShell";
import { formatTimestamp, SECTIONS } from "../utils/format";
import { playClickSound } from "../utils/sound";
import type { APIResponse, Role, UserSession } from "../types/auth";

const PROFILE_CONFIG = SECTIONS.find((s) => s.id === "profile")!;

export function ProfilePage() {
  const { username, email, role, logout, updateUsername } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ApiResult | null>(null);
  const requestIdRef = useRef(0);

  const [profileName, setProfileName] = useState(username ?? "");
  const [profileMsg, setProfileMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [pwSaving, setPwSaving] = useState(false);

  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [twoFactorSaving, setTwoFactorSaving] = useState(false);
  const [disable2faOpen, setDisable2faOpen] = useState(false);
  const [disable2faPw, setDisable2faPw] = useState("");
  const [disable2faShowPw, setDisable2faShowPw] = useState(false);
  const [disable2faErr, setDisable2faErr] = useState<string | null>(null);

  const [mySessions, setMySessions] = useState<UserSession[]>([]);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const showToast = (type: "ok" | "err", text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  };

  useEffect(() => {
    setProfileName(username ?? "");
  }, [username]);

  const loadProfile = useCallback(async () => {
    setProfileMsg(null);
    setPwMsg(null);
    const reqId = ++requestIdRef.current;
    setLoading(true);
    try {
      const res = await httpClient.get<APIResponse<Record<string, unknown>>>(
        PROFILE_CONFIG.endpoint
      );
      if (reqId !== requestIdRef.current) return;
      setResult({
        status: res.status,
        ok: true,
        message: res.data?.message ?? "Access granted.",
        requestUrl: PROFILE_CONFIG.endpoint,
        payload: res.data?.data ?? null,
        raw: res.data,
      });
      setTwoFactorEnabled(Boolean(res.data?.data?.twoFactorEnabled));
      void PortalService.getMySessions()
        .then((s) => s.success && s.data && setMySessions(s.data))
        .catch(() => {});
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setResult(toErrorApiResult(err, PROFILE_CONFIG.endpoint));
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    playClickSound();
    setProfileMsg(null);
    const trimmed = profileName.trim();
    if (trimmed.length < 2 || trimmed.length > 50) {
      setProfileMsg({
        type: "err",
        text: "Display name must be 2 to 50 characters.",
      });
      return;
    }

    setProfileSaving(true);
    try {
      const res = await PortalService.updateProfile(trimmed);
      if (res.success) {
        updateUsername(trimmed);
        setProfileMsg({
          type: "ok",
          text: "Display name updated successfully.",
        });
      } else {
        setProfileMsg({ type: "err", text: res.message || "Update failed." });
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data) {
        const body = err.response.data as APIResponse<unknown>;
        setProfileMsg({ type: "err", text: body.message || "Update failed." });
      } else {
        setProfileMsg({ type: "err", text: "Network error." });
      }
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    playClickSound();
    setPwMsg(null);
    if (!currentPassword) {
      setPwMsg({ type: "err", text: "Enter your current password." });
      return;
    }
    if (!isPasswordAcceptable(newPassword)) {
      setPwMsg({
        type: "err",
        text: "Use 8 characters with at least 3 character types.",
      });
      return;
    }

    setPwSaving(true);
    try {
      const res = await PortalService.changePassword(
        currentPassword,
        newPassword
      );
      if (res.success) {
        setCurrentPassword("");
        setNewPassword("");
        setPwMsg({ type: "ok", text: "Password changed successfully." });
      } else {
        setPwMsg({
          type: "err",
          text: res.message || "Password change failed.",
        });
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data) {
        const body = err.response.data as APIResponse<unknown>;
        setPwMsg({
          type: "err",
          text: body.message || "Password change failed.",
        });
      } else {
        setPwMsg({ type: "err", text: "Network error." });
      }
    } finally {
      setPwSaving(false);
    }
  };

  const handleToggleTwoFactor = async () => {
    playClickSound();
    if (twoFactorEnabled) {
      setDisable2faPw("");
      setDisable2faErr(null);
      setDisable2faShowPw(false);
      setDisable2faOpen(true);
      return;
    }
    setTwoFactorSaving(true);
    try {
      const res = await PortalService.toggleTwoFactor(true);
      if (res.success) {
        setTwoFactorEnabled(true);
        showToast("ok", res.message);
      }
    } catch {
      showToast("err", "Could not enable 2FA.");
    } finally {
      setTwoFactorSaving(false);
    }
  };

  const confirmDisableTwoFactor = async (e: FormEvent) => {
    e.preventDefault();
    playClickSound();
    setDisable2faErr(null);
    if (!disable2faPw) {
      setDisable2faErr("Please enter your current password.");
      return;
    }
    setTwoFactorSaving(true);
    try {
      const res = await PortalService.toggleTwoFactor(false, disable2faPw);
      if (res.success) {
        setTwoFactorEnabled(false);
        setDisable2faOpen(false);
        setDisable2faPw("");
        showToast("ok", res.message);
      }
    } catch (err) {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.message
          ? err.response.data.message
          : "Current password is incorrect.";
      setDisable2faErr(msg);
    } finally {
      setTwoFactorSaving(false);
    }
  };

  const handleRevokeMySession = async (sessionId: number) => {
    playClickSound();
    try {
      const res = await PortalService.revokeMySession(sessionId);
      if (res.success) {
        showToast("ok", "Device session logged out.");
        const updated = await PortalService.getMySessions();
        if (updated.success && updated.data) setMySessions(updated.data);
      }
    } catch {
      showToast("err", "Could not revoke session.");
    }
  };

  const handleRevokeAllMySessions = async () => {
    playClickSound();
    try {
      const res = await PortalService.revokeAllMySessions();
      if (res.success) {
        showToast("ok", "All active device sessions logged out.");
        await logout();
        navigate("/login", { replace: true });
      }
    } catch {
      showToast("err", "Could not revoke sessions.");
    }
  };

  const currentRole: Role = role ?? "USER";
  const authorities = Array.isArray(result?.payload?.authorities)
    ? (result.payload.authorities as string[]).join(", ")
    : `ROLE_${currentRole}`;

  return (
    <SectionResultShell
      config={PROFILE_CONFIG}
      result={result}
      loading={loading}
      onRefresh={() => void loadProfile()}
      toast={toast}
      modals={
        disable2faOpen ? (
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Confirm disable 2FA"
            onClick={() => setDisable2faOpen(false)}
          >
            <form
              className="modal-card"
              onClick={(e) => e.stopPropagation()}
              onSubmit={confirmDisableTwoFactor}
            >
              <h3>Confirm Password to Disable 2FA</h3>
              <p>
                For your security, please enter your current password before
                turning off Two-Factor Authentication.
              </p>

              {disable2faErr && <div className="alert-error">{disable2faErr}</div>}

              <div className="field">
                <label htmlFor="disable-2fa-pw">Current Password</label>
                <div className="password-wrap">
                  <input
                    id="disable-2fa-pw"
                    type={disable2faShowPw ? "text" : "password"}
                    maxLength={8}
                    placeholder="Enter current password"
                    value={disable2faPw}
                    onChange={(e) => setDisable2faPw(e.target.value.slice(0, 8))}
                    autoFocus
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setDisable2faShowPw((prev) => !prev)}
                    aria-label={disable2faShowPw ? "Hide password" : "Show password"}
                  >
                    <EyeIcon visible={disable2faShowPw} />
                  </button>
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setDisable2faOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-danger-ghost"
                  disabled={twoFactorSaving}
                >
                  {twoFactorSaving ? "Verifying..." : "Disable 2FA"}
                </button>
              </div>
            </form>
          </div>
        ) : null
      }
    >
      <section className="access-card granted">
        <div className="access-head">
          <div className="access-icon" aria-hidden="true">✅</div>
          <div>
            <h3 className="access-title">Account Verified</h3>
            <p className="access-message">
              Signed in as <strong>{email}</strong> with authority{" "}
              <strong>{authorities}</strong>.
            </p>
          </div>
        </div>
      </section>

      <div className="grid-2">
        <form className="card" onSubmit={handleSaveProfile}>
          <h3 className="card-title">Edit Display Name</h3>
          <p className="card-subtitle">
            Update the name shown across your portal.
          </p>

          {profileMsg && (
            <div
              className={profileMsg.type === "ok" ? "alert-success" : "alert-error"}
            >
              {profileMsg.text}
            </div>
          )}

          <div className="field">
            <label htmlFor="profile-email">Email (read-only)</label>
            <input id="profile-email" type="email" value={email ?? ""} disabled />
          </div>

          <div className="field">
            <label htmlFor="profile-name">Display Name</label>
            <input
              id="profile-name"
              type="text"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              required
            />
          </div>

          <button
            className="btn-primary btn-inline"
            type="submit"
            disabled={profileSaving}
          >
            {profileSaving ? "Saving..." : "Save Profile"}
          </button>
        </form>

        <form className="card" onSubmit={handleChangePassword}>
          <h3 className="card-title">Change Password</h3>
          <p className="card-subtitle">
            Requires your current password. New password must be 8 characters.
          </p>

          {pwMsg && (
            <div className={pwMsg.type === "ok" ? "alert-success" : "alert-error"}>
              {pwMsg.text}
            </div>
          )}

          <div className="field">
            <label htmlFor="cur-pw">Current Password</label>
            <div className="password-wrap">
              <input
                id="cur-pw"
                type={showCurrentPassword ? "text" : "password"}
                maxLength={8}
                placeholder="Current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value.slice(0, 8))}
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowCurrentPassword((prev) => !prev)}
                aria-label={
                  showCurrentPassword
                    ? "Hide current password"
                    : "Show current password"
                }
                title={
                  showCurrentPassword
                    ? "Hide current password"
                    : "Show current password"
                }
              >
                <EyeIcon visible={showCurrentPassword} />
              </button>
            </div>
          </div>

          <div className="field">
            <label htmlFor="new-pw">New Password</label>
            <div className="password-wrap">
              <input
                id="new-pw"
                type={showNewPassword ? "text" : "password"}
                maxLength={8}
                placeholder="Exactly 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value.slice(0, 8))}
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={
                  showNewPassword ? "Hide new password" : "Show new password"
                }
                title={
                  showNewPassword ? "Hide new password" : "Show new password"
                }
              >
                <EyeIcon visible={showNewPassword} />
              </button>
            </div>
            <PasswordStrength password={newPassword} />
          </div>

          <button
            className="btn-primary btn-inline"
            type="submit"
            disabled={pwSaving}
          >
            {pwSaving ? "Updating..." : "Update Password"}
          </button>
        </form>
      </div>

      <section className="card" style={{ marginBottom: 16 }}>
        <div className="twofa-row">
          <div>
            <h3 className="card-title">Two-Factor Authentication (2FA)</h3>
            <p className="card-subtitle" style={{ marginBottom: 0 }}>
              Require a 6-digit OTP verification code every time you sign in.
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span
              className={`status-pill ${twoFactorEnabled ? "allowed" : "locked"}`}
            >
              {twoFactorEnabled ? "Enabled" : "Disabled"}
            </span>
            <button
              type="button"
              className={twoFactorEnabled ? "btn-ghost" : "btn-primary btn-inline"}
              disabled={twoFactorSaving}
              onClick={handleToggleTwoFactor}
            >
              {twoFactorSaving
                ? "Saving..."
                : twoFactorEnabled
                ? "Disable 2FA"
                : "Enable 2FA"}
            </button>
          </div>
        </div>
      </section>

      <section className="card" style={{ marginBottom: 16 }}>
        <div className="twofa-row" style={{ marginBottom: 12 }}>
          <div>
            <h3 className="card-title">Active Devices</h3>
            <p className="card-subtitle" style={{ marginBottom: 0 }}>
              Persistent login sessions stored in MySQL (
              <span className="mono">user_sessions</span>).
            </p>
          </div>
          {mySessions.length > 0 && (
            <button
              type="button"
              className="btn-danger-ghost"
              onClick={handleRevokeAllMySessions}
            >
              Logout all devices
            </button>
          )}
        </div>

        <div className="table-wrap table-scroll">
          <table className="perm-table table-compact">
            <thead>
              <tr>
                <th>Device</th>
                <th>IP Address</th>
                <th>Signed In</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {mySessions.length === 0 ? (
                <tr>
                  <td colSpan={4} className="empty-cell">
                    No active sessions found.
                  </td>
                </tr>
              ) : (
                mySessions.map((s) => (
                  <tr key={s.id}>
                    <td className="perm-name">{s.deviceLabel}</td>
                    <td className="mono">{s.ipAddress}</td>
                    <td className="perm-desc">{formatTimestamp(s.createdAt)}</td>
                    <td>
                      <button
                        type="button"
                        className="btn-ghost btn-sm"
                        onClick={() => handleRevokeMySession(s.id)}
                      >
                        Logout
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </SectionResultShell>
  );
}
