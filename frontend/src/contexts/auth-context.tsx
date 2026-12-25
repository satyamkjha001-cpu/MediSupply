"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { OrganizationCapability } from "@/types/common";
import type {
  AuthenticatedUser,
  LoginPayload,
} from "@/types/auth";
import type { ApiSuccessResponse } from "@/types/api";
import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import { ApiError } from "@/lib/api/api-error";

export type AuthStatus =
  | "loading"
  | "authenticated"
  | "unauthenticated"
  | "error";

interface AuthContextValue {
  status: AuthStatus;
  user: AuthenticatedUser | null;
  role: OrganizationCapability;
  isAuthenticated: boolean;
  error: ApiError | null;
  logoutError: ApiError | null;
  isLoggingOut: boolean;
  setRole: (role: OrganizationCapability) => void;
  refreshSession: () => Promise<void>;
  login: (payload: LoginPayload) => Promise<AuthenticatedUser>;
  logout: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// Holds the signed-in user for the whole app. The access token itself stays in an
// HttpOnly cookie that this code cannot read.
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [logoutError, setLogoutError] = useState<ApiError | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const logoutInFlightRef = useRef(false);
  const [role, setRole] =
    useState<OrganizationCapability>("buyer");

  const refreshSession = useCallback(async () => {
    setStatus("loading");
    setError(null);

    try {
      const response = await apiClient.get<ApiSuccessResponse<AuthenticatedUser>>(
        API_ENDPOINTS.auth.me
      );
      setUser(response.data);
      setStatus("authenticated");
    } catch (sessionError) {
      if (sessionError instanceof ApiError && sessionError.statusCode === 401) {
        setUser(null);
        setStatus("unauthenticated");
        return;
      }

      // A network/server failure must not be mistaken for an expired session.
      setUser(null);
      setError(
        sessionError instanceof ApiError
          ? sessionError
          : new ApiError("Unable to restore the session.", 0, "NETWORK_ERROR")
      );
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    // Initial session restoration happens once per provider mount. A page
    // refresh remounts the provider and revalidates through /api/auth/me.
    void Promise.resolve().then(() => refreshSession());
  }, [refreshSession]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setError(null);
      setStatus("unauthenticated");
    };

    window.addEventListener("medisupply:unauthorized", handleUnauthorized);
    return () =>
      window.removeEventListener("medisupply:unauthorized", handleUnauthorized);
  }, []);

  const login = async (payload: LoginPayload) => {
    setError(null);
    try {
      const response = await apiClient.post<ApiSuccessResponse<{
        user: AuthenticatedUser;
      }>>(API_ENDPOINTS.auth.login, payload);

      setUser(response.data.user);
      setStatus("authenticated");
      return response.data.user;
    } catch (loginError) {
      if (loginError instanceof ApiError) {
        setError(loginError);
        if (loginError.statusCode === 401) {
          setUser(null);
          setStatus("unauthenticated");
        } else if (loginError.statusCode === 0) {
          setStatus("error");
        }
      }
      throw loginError;
    }
  };

  const logout = async (): Promise<boolean> => {
    if (logoutInFlightRef.current) return false;

    logoutInFlightRef.current = true;
    setIsLoggingOut(true);
    setLogoutError(null);

    try {
      await apiClient.post<{
        success: true;
        message: string;
      }>(API_ENDPOINTS.auth.logout);

      // Only confirmed server-side cookie clearing ends the visible session.
      setUser(null);
      setError(null);
      setLogoutError(null);
      setStatus("unauthenticated");
      return true;
    } catch (logoutFailure) {
      const normalizedError =
        logoutFailure instanceof ApiError && logoutFailure.statusCode !== 0
          ? logoutFailure
          : new ApiError(
              "Logout could not be confirmed. Your session remains active.",
              0,
              "LOGOUT_NETWORK_ERROR"
            );

      setLogoutError(normalizedError);
      setStatus((currentStatus) =>
        currentStatus === "loading" || currentStatus === "error"
          ? currentStatus
          : "authenticated"
      );
      return false;
    } finally {
      logoutInFlightRef.current = false;
      setIsLoggingOut(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        status,
        user,
        role,
        isAuthenticated: user !== null,
        error,
        logoutError,
        isLoggingOut,
        setRole,
        refreshSession,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
