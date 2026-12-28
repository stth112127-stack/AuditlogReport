import { httpClient } from "./api";
import type {
  AnalyticsData,
  APIResponse,
  NotificationsData,
  ReportType,
  ReportsPageData,
  Role,
  SecurityReport,
  UserSession,
  UserSummary,
} from "../types/auth";

export const PortalService = {
  async updateProfile(username: string) {
    const res = await httpClient.put<APIResponse<UserSummary>>("/api/user/profile", {
      username,
    });
    return res.data;
  },

  async changePassword(currentPassword: string, newPassword: string) {
    const res = await httpClient.put<APIResponse<Record<string, string>>>(
      "/api/user/password",
      { currentPassword, newPassword }
    );
    return res.data;
  },

  async toggleTwoFactor(enabled: boolean, currentPassword?: string) {
    const res = await httpClient.put<APIResponse<{ twoFactorEnabled: boolean }>>(
      "/api/user/2fa",
      currentPassword ? { enabled, currentPassword } : { enabled }
    );
    return res.data;
  },

  async adminUpdateUserStatus(userId: number, enabled: boolean) {
    const res = await httpClient.put<APIResponse<UserSummary>>(
      `/api/admin/users/${userId}/status`,
      { enabled }
    );
    return res.data;
  },

  async updateUserTwoFactor(userId: number, enabled: boolean) {
    const res = await httpClient.put<APIResponse<UserSummary>>(
      `/api/superadmin/users/${userId}/2fa`,
      { enabled }
    );
    return res.data;
  },

  async getMySessions() {
    const res = await httpClient.get<APIResponse<UserSession[]>>("/api/user/sessions");
    return res.data;
  },

  async revokeMySession(sessionId: number) {
    const res = await httpClient.delete<APIResponse<Record<string, string>>>(
      `/api/user/sessions/${sessionId}`
    );
    return res.data;
  },

  async revokeAllMySessions() {
    const res = await httpClient.post<APIResponse<{ count: number }>>(
      "/api/user/sessions/revoke-all"
    );
    return res.data;
  },

  async getAllSessions() {
    const res = await httpClient.get<APIResponse<UserSession[]>>("/api/superadmin/sessions");
    return res.data;
  },

  async revokeAnySession(sessionId: number) {
    const res = await httpClient.delete<APIResponse<Record<string, string>>>(
      `/api/superadmin/sessions/${sessionId}`
    );
    return res.data;
  },

  async getAnalytics() {
    const res = await httpClient.get<APIResponse<AnalyticsData>>("/api/admin/analytics");
    return res.data;
  },

  async updateUserRole(userId: number, role: Role) {
    const res = await httpClient.put<APIResponse<UserSummary>>(
      `/api/superadmin/users/${userId}/role`,
      { role }
    );
    return res.data;
  },

  async deleteUser(userId: number) {
    const res = await httpClient.delete<APIResponse<Record<string, unknown>>>(
      `/api/superadmin/users/${userId}`
    );
    return res.data;
  },

  async createReport(payload: {
    type: ReportType;
    alertId?: number;
    targetUserId?: number;
    targetEmail?: string;
    requestedRole?: Role;
    note: string;
  }) {
    const res = await httpClient.post<APIResponse<SecurityReport>>(
      "/api/admin/reports",
      payload
    );
    return res.data;
  },

  async getMyReports() {
    const res = await httpClient.get<APIResponse<SecurityReport[]>>(
      "/api/admin/reports/mine"
    );
    return res.data;
  },

  async getNotifications(category = "ALL", unreadOnly = false) {
    const params = new URLSearchParams();
    if (category && category !== "ALL") params.set("category", category);
    if (unreadOnly) params.set("unreadOnly", "true");
    const qs = params.toString();
    const res = await httpClient.get<APIResponse<NotificationsData>>(
      qs ? `/api/notifications?${qs}` : "/api/notifications"
    );
    return res.data;
  },

  async markNotificationRead(id: number) {
    const res = await httpClient.put<APIResponse<Record<string, string>>>(
      `/api/notifications/${id}/read`
    );
    return res.data;
  },

  async markAllNotificationsRead() {
    const res = await httpClient.put<APIResponse<{ updated: number }>>(
      "/api/notifications/read-all"
    );
    return res.data;
  },

  async getAllReports(status: "PENDING" | "HISTORY" = "PENDING", page = 0, size = 10) {
    const res = await httpClient.get<APIResponse<ReportsPageData>>(
      `/api/superadmin/reports?status=${status}&page=${page}&size=${size}`
    );
    return res.data;
  },

  async resolveReport(id: number, action: "APPROVE" | "REJECT" | "RESOLVE") {
    const res = await httpClient.put<APIResponse<SecurityReport>>(
      `/api/superadmin/reports/${id}/resolve`,
      { action }
    );
    return res.data;
  },
};
