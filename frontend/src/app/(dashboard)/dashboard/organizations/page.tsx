"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Building2, Plus } from "lucide-react";

import { FormError } from "@/components/forms/form-error";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { VerificationCard } from "@/features/organizations/components/verification-card";
import { getMyOrganizations } from "@/features/organizations/services/verification.service";
import type { OrganizationMembership } from "@/types/organization";

export default function OrganizationsPage() {
  const [organizations, setOrganizations] = useState<OrganizationMembership[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const result = await getMyOrganizations();
      setOrganizations(result);
      setError(null);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load your organizations."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void getMyOrganizations()
      .then((result) => {
        if (active) {
          setOrganizations(result);
          setError(null);
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load your organizations."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Organization workspace"
        title="Your organizations"
        description="Manage organization details, verification status, and private supporting documents."
        actions={
          <Link href="/dashboard/organizations/onboarding">
            <Button>
              <Plus aria-hidden="true" className="h-4 w-4" />
              Start onboarding
            </Button>
          </Link>
        }
      />

      <FormError message={error} />

      {loading ? (
        <p role="status" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading your organizations...
        </p>
      ) : organizations.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <Building2 aria-hidden="true" className="h-8 w-8 text-teal-700" />
            <h2 className="text-lg font-semibold text-slate-900">No organizations yet</h2>
            <p className="max-w-md text-sm text-slate-600">
              Start buyer or supplier onboarding to create an organization or add a capability to one you already own.
            </p>
            <Link href="/dashboard/organizations/onboarding">
              <Button>Begin onboarding</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {organizations.map((organization) => (
            <Card key={organization.id}>
              <CardHeader className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>{organization.name}</CardTitle>
                  <p className="mt-1 text-sm text-slate-500">
                    {organization.email} · {organization.membership_role}
                  </p>
                </div>
                <Link
                  href="/dashboard/organizations/onboarding"
                  className="text-sm font-medium text-teal-700 hover:underline"
                >
                  Add a capability
                </Link>
              </CardHeader>
              <CardContent className="space-y-4">
                {organization.verifications.length ? (
                  <div className="grid gap-4 xl:grid-cols-2">
                    {organization.verifications.map((verification) => (
                      <VerificationCard
                        key={verification.id}
                        organization={organization}
                        verification={verification}
                        onUpdated={reload}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">
                    No buyer or supplier verification has been started for this organization.
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

    </div>
  );
}
