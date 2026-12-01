"use client";

import { createContext, useContext, useState } from "react";
import type { Organization } from "@/types/organization";

interface OrganizationContextValue {
  activeOrganization: Organization | null;
  setActiveOrganization: (org: Organization | null) => void;
}

const OrganizationContext = createContext<OrganizationContextValue | undefined>(
  undefined
);

export function OrganizationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [activeOrganization, setActiveOrganization] =
    useState<Organization | null>(null);

  return (
    <OrganizationContext.Provider
      value={{ activeOrganization, setActiveOrganization }}
    >
      {children}
    </OrganizationContext.Provider>
  );
}

export function useOrganization(): OrganizationContextValue {
  const ctx = useContext(OrganizationContext);
  if (!ctx) {
    throw new Error(
      "useOrganization must be used within an OrganizationProvider"
    );
  }
  return ctx;
}
