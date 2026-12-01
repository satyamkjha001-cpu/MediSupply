"use client";

import { createContext, useContext, useState } from "react";
import type { OrganizationRole } from "@/types/common";
import type { User } from "@/types/user";
import { clearStoredToken } from "@/lib/auth/session";

interface AuthContextValue {
  user: User | null;
  role: OrganizationRole;
  isAuthenticated: boolean;
  setRole: (role: OrganizationRole) => void;
  setUser: (user: User | null) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<OrganizationRole>("buyer");

  const logout = () => {
    clearStoredToken();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        isAuthenticated: user !== null,
        setRole,
        setUser,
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
