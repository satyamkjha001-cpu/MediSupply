"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { LoadingState } from "@/components/common/loading-state";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { getMyOrganizations } from "@/features/organizations/services/verification.service";
import {
  approvedOrganizations,
  errorMessage,
} from "@/features/quotations/quotation-utils";
import {
  discoverSupplierRfqs,
  getOrganizationRfqs,
} from "@/features/rfqs/services/rfq.service";
import type { OrganizationMembership } from "@/types/organization";
import type { Rfq } from "@/types/rfq";
import { BuyerQuotations } from "./buyer-quotations";
import { RfqPicker } from "./rfq-picker";
import { SupplierInvitations } from "./supplier-invitations";
import { SupplierQuotation } from "./supplier-quotation";

// The API returns at most 100 RFQs per page. Older ones open from their own page.
const PICKER_LIMIT = 100;

// One page for both sides: suppliers write and submit offers, buyers compare and
// decide. The chosen RFQ is kept in the address as ?rfqId=, so links, refresh and
// the back button work.
function QuotationsContent() {
  const { user } = useAuth();
  const router = useRouter();
  const requestedRfqId = useSearchParams().get("rfqId") ?? "";
  const rfqId = /^[1-9]\d*$/.test(requestedRfqId) ? requestedRfqId : "";
  const isSupplier = user?.platform_role === "supplier";
  const role = isSupplier ? "supplier" : "buyer";

  const [organizations, setOrganizations] = useState<OrganizationMembership[] | null>(null);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState("");
  const [rfqs, setRfqs] = useState<Rfq[]>([]);
  const [error, setError] = useState<string | null>(null);
  const organizationId = selectedOrganizationId || organizations?.[0]?.id || "";

  const loadOrganizations = useCallback(async () => {
    try {
      setOrganizations(approvedOrganizations(await getMyOrganizations(), role));
      setError(null);
    } catch (loadError) {
      setError(errorMessage(loadError, "Unable to load your organizations."));
    }
  }, [role]);

  useEffect(() => {
    void Promise.resolve().then(() => loadOrganizations());
  }, [loadOrganizations]);

  useEffect(() => {
    if (!organizationId) return;
    let active = true;
    const request = isSupplier
      ? discoverSupplierRfqs(organizationId, 1, PICKER_LIMIT)
      : getOrganizationRfqs(organizationId, 1, PICKER_LIMIT);
    request
      .then((result) => {
        // Drafts have not been published, so they cannot have quotations.
        if (active) setRfqs(result.rfqs.filter((rfq) => rfq.status !== "draft"));
      })
      .catch((loadError: unknown) => {
        if (active) setError(errorMessage(loadError, "Unable to load RFQs."));
      });
    return () => {
      active = false;
    };
  }, [isSupplier, organizationId]);

  const openRfq = (id: string) =>
    router.push(id ? `/dashboard/quotations?rfqId=${id}` : "/dashboard/quotations", {
      scroll: false,
    });

  if (error) {
    return (
      <ErrorState
        title="Quotations unavailable"
        description={error}
        action={
          <Button variant="outline" onClick={() => window.location.reload()}>
            Reload
          </Button>
        }
      />
    );
  }
  if (!organizations) return <LoadingState label="Loading quotations..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Procurement"
        title="Quotations"
        description={
          isSupplier
            ? "Price an RFQ and send your offer to the buyer."
            : "Compare supplier offers and choose the best one."
        }
      />
      {organizations.length === 0 ? (
        <EmptyState
          title={`Approved ${role} organization required`}
          description="An administrator must approve your organization before you can use quotations."
          action={
            <Button onClick={() => router.push("/dashboard/organizations")}>
              View organizations
            </Button>
          }
        />
      ) : (
        <>
          <RfqPicker
            organizations={organizations}
            organizationId={organizationId}
            onOrganizationChange={(id) => {
              setSelectedOrganizationId(id);
              setRfqs([]);
              openRfq("");
            }}
            rfqs={rfqs}
            rfqId={rfqId}
            onRfqChange={openRfq}
          />
          {isSupplier && (
            <SupplierInvitations
              key={organizationId}
              organizationId={organizationId}
              onOpenRfq={openRfq}
            />
          )}
          {/* The key gives each RFQ a fresh view, so nothing carries over. */}
          {rfqId ? (
            isSupplier ? (
              <SupplierQuotation
                key={`${organizationId}-${rfqId}`}
                organizationId={organizationId}
                rfqId={rfqId}
              />
            ) : (
              <BuyerQuotations
                key={rfqId}
                rfqId={rfqId}
                onAwarded={() =>
                  setRfqs((current) =>
                    current.map((rfq) =>
                      rfq.id === rfqId ? { ...rfq, status: "awarded" } : rfq
                    )
                  )
                }
              />
            )
          ) : (
            <EmptyState
              title={rfqs.length > 0 ? "Choose an RFQ to begin" : "No RFQs yet"}
              description={
                rfqs.length > 0
                  ? isSupplier
                    ? "Pick an RFQ above to price it."
                    : "Pick an RFQ above to see its quotations."
                  : isSupplier
                    ? "Published RFQs that you may quote on appear here."
                    : "Publish an RFQ to start receiving quotations."
              }
            />
          )}
        </>
      )}
    </div>
  );
}

export default function QuotationsPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading quotations..." />}>
      <QuotationsContent />
    </Suspense>
  );
}
