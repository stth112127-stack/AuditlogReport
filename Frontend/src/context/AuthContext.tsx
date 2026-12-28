import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { httpClient, setInMemoryToken } from "../services/api";
import { AuthService } from "../services/AuthService";
import type { APIResponse, AuthResponseDto, LoginRequestDto, Role } from "../types/auth";

function parseJwtExpiry(token: string | null): number | null {
  if (!token) return null;
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const decoded = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof decoded.exp === "number" ? decoded.exp * 1000 : null;
  } catch {
    return null;
  }
}

interface AuthContextValue {
  token: string | null;
  tokenExpiresAt: number | null;
  username: string | null;
  email: string | null;
  role: Role | null;
  loading: boolean;
  login: (payload: LoginRequestDto) => Promise<APIResponse<AuthResponseDto>>;
  verifyTwoFactor: (challengeToken: string, otp: string) => Promise<APIResponse<AuthResponseDto>>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<boolean>;
  updateUsername: (name: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Module-level guard so React StrictMode double-mount does not rotate
// the one-time refresh token twice on F5 reload.
let restoreInFlight: Promise<{
  token: string;
  username: string;
  email: string | null;
  role: Role;
} | null> | null = null;

async function restoreSessionOnce() {
  if (!restoreInFlight) {
    restoreInFlight = (async () => {
      try {
        const refreshRes = await httpClient.post<APIResponse<AuthResponseDto>>(
          "/api/auth/refresh"
        );
        const data = refreshRes.data?.data as
          | (AuthResponseDto & { accessToken?: string })
          | null;
        const newAccessToken = data?.accessToken ?? data?.token;

        if (!refreshRes.data.success || !newAccessToken) {
          return null;
        }

        setInMemoryToken(newAccessToken);
        const meRes = await httpClient.get("/api/user/me");
        if (meRes.data.success && meRes.data.data) {
          const rawAuthority: string = meRes.data.data.authorities?.[0] ?? "";
          return {
            token: newAccessToken,
            username: meRes.data.data.username ?? meRes.data.data.email,
            email: meRes.data.data.email ?? null,
            role: rawAuthority.replace("ROLE_", "") as Role,
          };
        }
        return null;
      } catch {
        setInMemoryToken(null);
        return null;
      } finally {
        // Clear shortly after so future real reloads run fresh
        setTimeout(() => {
          restoreInFlight = null;
        }, 500);
      }
    })();
  }
  return restoreInFlight;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [tokenExpiresAt, setTokenExpiresAt] = useState<number | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    restoreSessionOnce().then((session) => {
      if (!active) return;
      if (session) {
        setInMemoryToken(session.token);
        setToken(session.token);
        setTokenExpiresAt(parseJwtExpiry(session.token));
        setUsername(session.username);
        setEmail(session.email);
        setRole(session.role);
      } else {
        setInMemoryToken(null);
        setToken(null);
        setTokenExpiresAt(null);
        setUsername(null);
        setEmail(null);
        setRole(null);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  // Listen for silent token refreshes and revoked/expired session events from api.ts
  useEffect(() => {
    const handleRefreshed = (e: Event) => {
      const newToken = (e as CustomEvent<string>).detail;
      if (newToken) {
        setInMemoryToken(newToken);
        setToken(newToken);
        setTokenExpiresAt(parseJwtExpiry(newToken));
      }
    };
    const handleExpired = () => {
      setInMemoryToken(null);
      setToken(null);
      setTokenExpiresAt(null);
      setUsername(null);
      setEmail(null);
      setRole(null);
    };
    window.addEventListener("rbp:token-refreshed", handleRefreshed);
    window.addEventListener("rbp:session-expired", handleExpired);
    return () => {
      window.removeEventListener("rbp:token-refreshed", handleRefreshed);
      window.removeEventListener("rbp:session-expired", handleExpired);
    };
  }, []);

  // Lightweight heartbeat while logged in: detects SUPERADMIN "Force Logout"
  // within a few seconds even if the user sits idle on /overview.
  useEffect(() => {
    if (!token) return;
    let active = true;
    const checkSession = async () => {
      try {
        await httpClient.get("/api/user/me");
      } catch {
        // api.ts interceptor attempts refresh; if revoked it dispatches rbp:session-expired
        if (!active) return;
      }
    };
    const timer = window.setInterval(() => void checkSession(), 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [token]);

  const login = useCallback(async (payload: LoginRequestDto) => {
    const body = await AuthService.login(payload);
    if (body.success && body.data && !body.data.requiresTwoFactor) {
      const data = body.data as AuthResponseDto & { accessToken?: string };
      const accessToken = data.accessToken ?? data.token;
      setInMemoryToken(accessToken);
      setToken(accessToken);
      setTokenExpiresAt(parseJwtExpiry(accessToken));
      setUsername(body.data.username);
      setEmail(body.data.email ?? payload.email);
      setRole(body.data.role);
    }
    return body;
  }, []);

  const verifyTwoFactor = useCallback(async (challengeToken: string, otp: string) => {
    const body = await AuthService.verifyTwoFactor(challengeToken, otp);
    if (body.success && body.data) {
      const data = body.data as AuthResponseDto & { accessToken?: string };
      const accessToken = data.accessToken ?? data.token;
      setInMemoryToken(accessToken);
      setToken(accessToken);
      setTokenExpiresAt(parseJwtExpiry(accessToken));
      setUsername(body.data.username);
      setEmail(body.data.email);
      setRole(body.data.role);
    }
    return body;
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const refreshRes = await httpClient.post<APIResponse<AuthResponseDto>>("/api/auth/refresh");
      const data = refreshRes.data?.data as (AuthResponseDto & { accessToken?: string }) | null;
      const newAccessToken = data?.accessToken ?? data?.token;

      if (refreshRes.data.success && newAccessToken) {
        setInMemoryToken(newAccessToken);
        setToken(newAccessToken);
        setTokenExpiresAt(parseJwtExpiry(newAccessToken));
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  const updateUsername = useCallback((name: string) => {
    setUsername(name);
  }, []);

  const logout = useCallback(async () => {
    try {
      await httpClient.post("/api/auth/logout");
    } finally {
      setInMemoryToken(null);
      setToken(null);
      setTokenExpiresAt(null);
      setUsername(null);
      setEmail(null);
      setRole(null);
    }
  }, []);

  const value = useMemo(
    () => ({
      token,
      tokenExpiresAt,
      username,
      email,
      role,
      loading,
      login,
      verifyTwoFactor,
      logout,
      refreshSession,
      updateUsername,
    }),
    [
      token,
      tokenExpiresAt,
      username,
      email,
      role,
      loading,
      login,
      verifyTwoFactor,
      logout,
      refreshSession,
      updateUsername,
    ]
  );

  if (loading) {
    return <div>Loading...</div>;
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
