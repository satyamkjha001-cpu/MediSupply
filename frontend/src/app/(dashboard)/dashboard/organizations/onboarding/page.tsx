"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { FormField } from "@/components/forms/form-field";
import { FormError } from "@/components/forms/form-error";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/auth-context";
import {
  attachBuyerOrganization,
  createBuyerOrganization,
  getMyOrganizations,
  registerSupplierOrganization,
} from "@/features/organizations/services/verification.service";
import type { OrganizationMembership } from "@/types/organization";

type OnboardingMode = "create" | "associate";

export default function OrganizationOnboardingPage() {
  const router = useRouter();
  const { user } = useAuth();
  const platformRole = user?.platform_role;
  const [organizations, setOrganizations] = useState<OrganizationMembership[]>([]);
  const [mode, setMode] = useState<OnboardingMode>("create");
  const [organizationId, setOrganizationId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loadingOrganizations, setLoadingOrganizations] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    void getMyOrganizations()
      .then((result) => {
        if (active) setOrganizations(result);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load existing organizations."
          );
        }
      })
      .finally(() => {
        if (active) setLoadingOrganizations(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const eligibleOrganizations = useMemo(
    () =>
      organizations.filter(
        (organization) =>
          ["owner", "admin"].includes(organization.membership_role) &&
          !organization.verifications.some(
            (verification) => verification.role_type === platformRole
          )
      ),
    [organizations, platformRole]
  );

  const roleLabel = platformRole === "supplier" ? "supplier" : "buyer";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (platformRole !== "buyer" && platformRole !== "supplier") {
      setError("Only buyer and supplier accounts can start organization onboarding.");
      return;
    }

    if (mode === "associate") {
      if (!organizationId) {
        setError("Choose an organization you actively own or administer.");
        return;
      }
    } else {
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (name.trim().length < 2 || name.trim().length > 150) {
        setError("Organization name must be between 2 and 150 characters.");
        return;
      }
      if (!emailPattern.test(email.trim())) {
        setError("Enter a valid organization email address.");
        return;
      }
      if (phone && !/^\+[1-9]\d{1,14}$/.test(phone.trim())) {
        setError("Phone number must use international E.164 format.");
        return;
      }
      if (address && (address.trim().length < 5 || address.trim().length > 200)) {
        setError("Address must be between 5 and 200 characters.");
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === "associate") {
        if (platformRole === "buyer") {
          await attachBuyerOrganization(organizationId);
        } else {
          await registerSupplierOrganization({ organization_id: organizationId });
        }
      } else {
        const payload = {
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || null,
          address: address.trim() || null,
        };
        if (platformRole === "buyer") {
          await createBuyerOrganization(payload);
        } else {
          await registerSupplierOrganization(payload);
        }
      }

      router.push("/dashboard/organizations");
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Organization onboarding could not be submitted."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (platformRole !== "buyer" && platformRole !== "supplier") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Organization onboarding unavailable</CardTitle>
          <CardDescription>
            Administrator accounts do not create buyer or supplier applications.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-7">
      <PageHeader
        eyebrow="Organization verification"
        title={`Start ${roleLabel} onboarding`}
        description="Create an organization or add this capability to an organization you actively own or administer. Verification remains pending until an administrator reviews the submitted documents."
      />

      <Card>
        <CardHeader>
          <CardTitle>{roleLabel === "buyer" ? "Buyer organization" : "Supplier organization"}</CardTitle>
          <CardDescription>
            The backend assigns the capability from your verified platform account; it is never accepted from this form.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-6 flex gap-2">
            <Button
              type="button"
              variant={mode === "create" ? "primary" : "outline"}
              onClick={() => setMode("create")}
            >
              Create organization
            </Button>
            <Button
              type="button"
              variant={mode === "associate" ? "primary" : "outline"}
              onClick={() => setMode("associate")}
              disabled={loadingOrganizations || eligibleOrganizations.length === 0}
            >
              Associate existing
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {mode === "associate" ? (
              <FormField
                label="Organization"
                htmlFor="organization"
                required
                hint="Only active owner/admin memberships are eligible. The server verifies your membership independently."
              >
                <Select
                  id="organization"
                  value={organizationId}
                  onChange={(event) => setOrganizationId(event.target.value)}
                  required
                >
                  <option value="">Select an organization</option>
                  {eligibleOrganizations.map((organization) => (
                    <option key={organization.id} value={organization.id}>
                      {organization.name} ({organization.membership_role})
                    </option>
                  ))}
                </Select>
              </FormField>
            ) : (
              <>
                <FormField label="Organization name" htmlFor="organization-name" required>
                  <Input
                    id="organization-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    minLength={2}
                    maxLength={150}
                    required
                  />
                </FormField>
                <FormField label="Organization email" htmlFor="organization-email" required>
                  <Input
                    id="organization-email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    maxLength={255}
                    required
                  />
                </FormField>
                <FormField
                  label="Phone"
                  htmlFor="organization-phone"
                  hint="Optional; use international E.164 format, for example +919876543210."
                >
                  <Input
                    id="organization-phone"
                    type="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="+919876543210"
                  />
                </FormField>
                <FormField
                  label="Address"
                  htmlFor="organization-address"
                  hint="Optional; if provided, enter between 5 and 200 characters."
                >
                  <Textarea
                    id="organization-address"
                    value={address}
                    onChange={(event) => setAddress(event.target.value)}
                    maxLength={200}
                  />
                </FormField>
              </>
            )}

            <FormError message={error} />
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" isLoading={submitting}>
                {mode === "associate"
                  ? `Add ${roleLabel} capability`
                  : `Create ${roleLabel} application`}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/dashboard/organizations")}
              >
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
