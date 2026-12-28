import type { PortalSection } from "../components/layouts/PortalLayout";
import type { Role } from "../types/auth";

export interface SectionConfig {
  id: Exclude<PortalSection, "overview">;
  title: string;
  description: string;
  endpoint: string;
  requiredLabel: string;
  allowedRoles: Role[];
}

export const SECTIONS: SectionConfig[] = [
  {
    id: "profile",
    title: "My Profile",
    description:
      "Edit your display name, change password, and inspect role authorities.",
    endpoint: "/api/user/me",
    requiredLabel: "USER, ADMIN, or SUPERADMIN",
    allowedRoles: ["USER", "ADMIN", "SUPERADMIN"],
  },
  {
    id: "admin",
    title: "Admin Dashboard",
    description:
      "Manage registered accounts, search by email or role, and control access.",
    endpoint: "/api/admin/dashboard",
    requiredLabel: "ADMIN or SUPERADMIN",
    allowedRoles: ["ADMIN", "SUPERADMIN"],
  },
  {
    id: "audit",
    title: "Audit Logs",
    description:
      "Review login activity, role changes, and blocked 403 access attempts.",
    endpoint: "/api/superadmin/audit",
    requiredLabel: "SUPERADMIN only",
    allowedRoles: ["SUPERADMIN"],
  },
];

export function getActionBadgeClass(action: string, statusCode: number): string {
  if (
    statusCode === 403 ||
    statusCode === 429 ||
    action.includes("LOCKED") ||
    action === "USER_DELETED"
  ) {
    return "danger";
  }
  if (statusCode === 401 || action.includes("FAILED")) {
    return "warn";
  }
  if (action === "LOGIN_SUCCESS" || action === "REGISTER") {
    return "success";
  }
  return "info";
}

export function formatCountdown(expiresAt: number | null, now: number): string {
  if (!expiresAt) return "Active";
  const remainingSec = Math.max(0, Math.floor((expiresAt - now) / 1000));
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}
