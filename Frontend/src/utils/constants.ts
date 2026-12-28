import type { PortalSection } from "../components/layouts/PortalLayout";
import type { Role } from "../types/auth";

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const SECTION_PATHS: Record<PortalSection, string> = {
  overview: "/overview",
  profile: "/profile",
  notifications: "/notifications",
  admin: "/admin/dashboard",
  audit: "/superadmin/audit",
};

export function getRoleBadgeClass(role: Role | null) {
  if (role === "SUPERADMIN") return "role-superadmin";
  if (role === "ADMIN") return "role-admin";
  return "role-user";
}
