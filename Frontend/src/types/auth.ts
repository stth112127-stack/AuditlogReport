export type Role = "USER" | "ADMIN" | "SUPERADMIN";

export interface APIResponse<T> {
  success: boolean;
  statusCode: number;
  date: string;
  message: string;
  data: T | null;
  error: Record<string, string> | null;
}

export interface AuthResponseDto {
  token: string;
  username: string;
  email: string;
  role: Role;
  requiresTwoFactor?: boolean;
  challengeToken?: string;
  demoOtp?: string;
}

export interface LoginRequestDto {
  email: string;
  password: string;
}

export interface UserSummary {
  id: number;
  username: string;
  email: string;
  role: Role;
  enabled: boolean;
  twoFactorEnabled?: boolean;
}

export interface AuditLog {
  id: number;
  actorEmail: string;
  action: string;
  target: string | null;
  statusCode: number;
  details: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt: string;
}

export interface UserSession {
  id: number;
  userEmail: string;
  ipAddress: string;
  deviceLabel: string;
  createdAt: string;
  expiresAt: string;
}

export interface AnalyticsDay {
  date: string;
  label: string;
  success: number;
  failed: number;
  denied: number;
}

export interface AnalyticsData {
  daily: AnalyticsDay[];
  roles: Record<Role, number>;
}

export interface AlertsData {
  count24h: number;
  alerts: AuditLog[];
}

export type ReportType = "ALERT_REPORT" | "ROLE_UPGRADE" | "DELETE_USER";
export type ReportStatus = "PENDING" | "APPROVED" | "REJECTED" | "RESOLVED";

export interface SecurityReport {
  id: number;
  type: ReportType;
  reporterEmail: string;
  alertId: number | null;
  targetUserId: number | null;
  targetEmail: string | null;
  requestedRole: Role | null;
  note: string;
  status: ReportStatus;
  reviewedBy: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

export interface ReportsPageData {
  pendingCount: number;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  reports: SecurityReport[];
}

export type NotificationCategory =
  | "SECURITY_ALERT"
  | "ESCALATION_REPORT"
  | "REPORT_DECISION";

export interface NotificationItem {
  id: number;
  recipientEmail: string;
  category: NotificationCategory;
  title: string;
  message: string;
  linkUrl: string | null;
  read: boolean;
  createdAt: string;
}

export interface NotificationsData {
  unreadCount: number;
  totalCount: number;
  notifications: NotificationItem[];
}


