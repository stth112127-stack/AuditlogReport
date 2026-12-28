import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import type { Role } from "../types/auth";

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: Role[]; // Optional: Role ကန့်သတ်ချင်မှ ထည့်ရန်
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { token, role, loading } = useAuth();

  // Page Refresh လုပ်ချိန် Session စစ်နေတုန်း Login Page ဆီ ချက်ချင်းပြန်မပို့မိစေရန်
  if (loading) {
    return <div>Loading...</div>;
  }

  // Login မဝင်ထားလျှင် Login Page သို့ ပို့မည်
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  // allowedRoles သတ်မှတ်ထားပြီး လက်ရှိ User ၏ role နှင့် မကိုက်ညီလျှင်
  if (allowedRoles && (!role || !allowedRoles.includes(role))) {
    return <Navigate to="/overview" replace />; // သို့မဟုတ် /unauthorized စာမျက်နှာသို့ ပို့နိုင်သည်
  }

  return <>{children}</>;
}
