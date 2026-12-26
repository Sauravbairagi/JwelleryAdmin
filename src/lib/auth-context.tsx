"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  ApiClientError,
  clearSessionStorage,
  getAccessToken,
  getStoredUserRaw,
  setAccessToken,
  setStoredUserRaw,
  setUnauthorizedHandler,
} from "@/lib/api/client";
import { authService } from "@/lib/api/services";
import type { LoginPayload, User } from "@/lib/api/types";

interface AuthContextValue {
  user: User | null;
  accessToken: string | null;
  isHydrated: boolean;
  isAuthenticated: boolean;
  login: (payload: LoginPayload) => Promise<User>;
  logout: (allSessions?: boolean) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function parseStoredUser(raw: string | null): User | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as User;
    if (parsed && typeof parsed.email === "string" && parsed.role === "admin") {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setTokenState] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  const clearAuth = useCallback(() => {
    clearSessionStorage();
    setUser(null);
    setTokenState(null);
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const token = getAccessToken();
      const storedUser = parseStoredUser(getStoredUserRaw());

      // Clear any leftover dummy preview session
      if (token === "dummy-admin-access-token") {
        clearSessionStorage();
        setIsHydrated(true);
        return;
      }

      if (token && storedUser && storedUser.role === "admin") {
        setTokenState(token);
        setUser(storedUser);
        setIsHydrated(true);

        // Verify active session & role with GET /auth/me
        void authService
          .me()
          .then((res) => {
            if (!active) return;
            const currentUser = res.data?.user;
            if (!currentUser || currentUser.role !== "admin") {
              clearAuth();
              router.replace("/login");
              return;
            }
            setStoredUserRaw(JSON.stringify(currentUser));
            setUser(currentUser);
            const latestToken = getAccessToken();
            if (latestToken) setTokenState(latestToken);
          })
          .catch((err) => {
            if (!active) return;
            if (err instanceof ApiClientError && !err.isNetworkError && (err.statusCode === 401 || err.statusCode === 403)) {
              clearAuth();
              router.replace("/login");
            }
          });
      } else {
        if (token || storedUser) {
          clearSessionStorage();
        }
        setIsHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, [clearAuth, router]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearAuth();
      router.replace("/login");
    });
    return () => setUnauthorizedHandler(null);
  }, [clearAuth, router]);

  const login = useCallback(async (payload: LoginPayload): Promise<User> => {
    const response = await authService.login(payload);
    const { user: loggedInUser, accessToken: token } = response.data;

    if (!loggedInUser || loggedInUser.role !== "admin") {
      clearSessionStorage();
      throw new Error(
        "Access denied. This portal is restricted to Aurelia administrator accounts only."
      );
    }

    setAccessToken(token);
    setStoredUserRaw(JSON.stringify(loggedInUser));
    setTokenState(token);
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const logout = useCallback(
    async (allSessions = false): Promise<void> => {
      try {
        await authService.logout(allSessions ? { allSessions: true } : {});
      } catch {
        // Still clear local session even if backend is unreachable
      } finally {
        clearAuth();
        router.replace("/login");
      }
    },
    [clearAuth, router]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      accessToken,
      isHydrated,
      isAuthenticated: Boolean(user && accessToken && user.role === "admin"),
      login,
      logout,
    }),
    [user, accessToken, isHydrated, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
