"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ApiError } from "@/lib/api/api-error";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { StatusBadge } from "@/components/common/status-badge";
import { LoadingState } from "@/components/common/loading-state";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { getRfqById } from "@/features/rfqs/services/rfq.service";
import {
  cancelRfq,
  closeRfq,
  createRfqInvitation,
  getRfqActivity,
  getRfqInvitations,
  publishRfq,
} from "@/features/rfqs/services/rfq.service";
import { useAuth } from "@/contexts/auth-context";
import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type { ApiCollectionResponse } from "@/types/api";
import type { Supplier } from "@/types/supplier";
import type { RfqActivity, RfqInvitation } from "@/types/rfq";
import type { Rfq } from "@/types/rfq";

function formatDate(value: string | null): string {
  if (!value) return "Not provided";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Invalid date"
    : date.toLocaleString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
}

type LifecycleAction = "publish" | "close" | "cancel";

const CONFIRMATIONS: Record<
  LifecycleAction,
  { title: string; description: string; confirmLabel: string }
> = {
  publish: {
    title: "Publish this RFQ?",
    description: "Suppliers can see it and send quotations. You cannot edit it afterwards.",
    confirmLabel: "Publish RFQ",
  },
  close: {
    title: "Close this RFQ?",
    description:
      "Suppliers can no longer quote, and you cannot accept the quotations you have received. It cannot be reopened.",
    confirmLabel: "Close RFQ",
  },
  cancel: {
    title: "Cancel this RFQ?",
    description: "It ends without an award and cannot be reopened.",
    confirmLabel: "Cancel RFQ",
  },
};

const ACTIVITY_LABELS: Record<string, string> = {
  "rfq.created": "RFQ created",
  "rfq.edited": "RFQ edited",
  "rfq.published": "RFQ published",
  "rfq.closed": "RFQ closed",
  "rfq.cancelled": "RFQ cancelled",
  "rfq.supplier_invited": "Supplier invited",
  "quotation.submitted": "Quotation received",
  "quotation.withdrawn": "Quotation withdrawn by the supplier",
  "quotation.accepted": "Quotation accepted",
  "quotation.rejected": "Quotation rejected",
  "purchase_order.created": "Purchase order created",
};

function formatSpecifications(
  specifications: Record<string, unknown> | null | undefined
): string {
  if (!specifications) return "";
  return JSON.stringify(specifications, null, 2);
}

export default function RfqDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const isValidId =
    typeof rawId === "string" && /^[1-9]\d*$/.test(rawId);

  // Suppliers cannot open the buyer RFQ list, so send them to discovery.
  const isBuyer = user?.platform_role === "buyer";
  const listHref = isBuyer ? "/dashboard/rfqs" : "/dashboard/rfqs/discover";

  const [rfq, setRfq] = useState<Rfq | null>(null);
  const [isLoading, setIsLoading] = useState(isValidId);
  const [error, setError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [isActing, setIsActing] = useState(false);
  const [confirming, setConfirming] = useState<LifecycleAction | null>(null);
  const [activity, setActivity] = useState<RfqActivity[]>([]);
  const [invitations, setInvitations] = useState<RfqInvitation[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [selectedSupplierId, setSelectedSupplierId] = useState("");

  const loadRfq = useCallback(async () => {
    if (!isValidId) return;
    setIsLoading(true);
    setError(null);
    setIsNotFound(false);
    try {
      const result = await getRfqById(rawId);
      setRfq(result);
    } catch (loadError) {
      if (loadError instanceof ApiError && loadError.statusCode === 404) {
        setIsNotFound(true);
      } else {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load this RFQ."
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, [isValidId, rawId]);

  useEffect(() => {
    if (isValidId) {
      void Promise.resolve().then(() => loadRfq());
    }
  }, [isValidId, loadRfq]);

  useEffect(() => {
    // Activity and invitations are visible to the buyer organization only.
    if (!isValidId || !rfq || !isBuyer) return;
    void Promise.resolve().then(async () => {
      try {
        const [activityResult, invitationResult] = await Promise.all([
          getRfqActivity(rfq.id),
          getRfqInvitations(rfq.id),
        ]);
        setActivity(activityResult);
        setInvitations(invitationResult);
      } catch {
        setActivity([]);
        setInvitations([]);
      }

      if (rfq.visibility === "private") {
        try {
          const supplierResult =
            await apiClient.get<ApiCollectionResponse<Supplier>>(
              API_ENDPOINTS.suppliers.base
            );
          setSuppliers(supplierResult.data);
        } catch {
          setSuppliers([]);
        }
      }
    });
  }, [isBuyer, isValidId, rfq]);

  if (!isValidId) {
    return (
      <div className="space-y-6">
        <EmptyState
          title="Invalid RFQ link"
          description="The RFQ ID in this address is invalid."
          action={
            <Button
              type="button"
              onClick={() => router.push(listHref)}
            >
              Back to RFQs
            </Button>
          }
        />
      </div>
    );
  }

  if (isLoading) {
    return <LoadingState label="Loading RFQ details..." />;
  }

  if (isNotFound) {
    return (
      <div className="space-y-6">
        <EmptyState
          title="RFQ not found"
          description="This RFQ may have been removed or the link may be incorrect."
          action={
            <Button
              type="button"
              onClick={() => router.push(listHref)}
            >
              Back to RFQs
            </Button>
          }
        />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title="RFQ details unavailable"
        description={error}
        action={
          <Button type="button" variant="outline" onClick={() => void loadRfq()}>
            Retry
          </Button>
        }
      />
    );
  }

  if (!rfq) {
    return (
      <EmptyState
        title="RFQ not available"
        description="No RFQ details could be loaded."
      />
    );
  }

  async function runLifecycle(
    action: LifecycleAction
  ) {
    if (!rfq) return;
    if (isActing) return;
    setIsActing(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const updated =
        action === "publish"
          ? await publishRfq(rfq.id)
          : action === "close"
            ? await closeRfq(rfq.id)
            : await cancelRfq(rfq.id);
      setRfq(updated);
      setActionNotice(
        action === "publish"
          ? "RFQ published successfully."
          : action === "close"
            ? "RFQ closed successfully."
            : "RFQ cancelled successfully."
      );
      const refreshed = await getRfqById(rfq.id);
      setRfq(refreshed);
      setActivity(await getRfqActivity(rfq.id));
    } catch (actionFailure) {
      setActionError(
        actionFailure instanceof Error
          ? actionFailure.message
          : "The RFQ status could not be changed."
      );
    } finally {
      setConfirming(null);
      setIsActing(false);
    }
  }

  async function inviteSupplier() {
    if (!rfq) return;
    if (!selectedSupplierId || isActing) return;
    setIsActing(true);
    setActionError(null);
    setActionNotice(null);
    try {
      await createRfqInvitation(rfq.id, selectedSupplierId);
      setActionNotice("Supplier invited successfully.");
      setInvitations(await getRfqInvitations(rfq.id));
      setActivity(await getRfqActivity(rfq.id));
      setSelectedSupplierId("");
    } catch (invitationFailure) {
      setActionError(
        invitationFailure instanceof Error
          ? invitationFailure.message
          : "The supplier could not be invited."
      );
    } finally {
      setIsActing(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Procurement"
        title={rfq.title}
        description={rfq.description || "No description provided."}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push(listHref)}
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              Back to RFQs
            </Button>
            {user?.platform_role === "buyer" && rfq.status === "draft" && (
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push(`/dashboard/rfqs/${rfq.id}/edit`)}
              >
                Edit RFQ
              </Button>
            )}
            {user?.platform_role === "buyer" && rfq.status === "draft" && (
              <Button
                type="button"
                onClick={() => setConfirming("publish")}
              >
                Publish
              </Button>
            )}
            {user?.platform_role === "buyer" && rfq.status === "published" && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirming("close")}
              >
                Close RFQ
              </Button>
            )}
            {rfq.status !== "draft" && user?.platform_role !== "admin" && (
              <Link
                href={`/dashboard/quotations?rfqId=${encodeURIComponent(rfq.id)}`}
                className="inline-flex h-10 items-center rounded-lg bg-[#0f2942] px-4 text-sm font-medium text-white hover:bg-[#163a5c]"
              >
                {isBuyer
                  ? "View quotations"
                  : rfq.status === "published"
                    ? "Quote on this RFQ"
                    : "View your quotation"}
              </Link>
            )}
            {user?.platform_role === "buyer" &&
              ["draft", "published"].includes(rfq.status) && (
                <Button
                  type="button"
                  variant="danger-ghost"
                  onClick={() => setConfirming("cancel")}
                >
                  Cancel RFQ
                </Button>
              )}
          </>
        }
      />

      {actionNotice && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {actionNotice}
        </div>
      )}
      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {actionError}
        </div>
      )}

      <Card className="p-4 sm:p-6">
        <h2 className="text-base font-semibold text-slate-950">RFQ information</h2>
        <dl className="mt-5 grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              RFQ ID
            </dt>
            <dd className="mt-1 font-mono text-sm text-slate-900">{rfq.id}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Status
            </dt>
            <dd className="mt-2">
              <StatusBadge status={rfq.status} />
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Visibility
            </dt>
            <dd className="mt-1 text-sm capitalize text-slate-900">
              {rfq.visibility}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Delivery location
            </dt>
            <dd className="mt-1 text-sm text-slate-900">
              {rfq.delivery_location || "Not provided"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Currency
            </dt>
            <dd className="mt-1 text-sm text-slate-900">{rfq.currency}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Submission deadline
            </dt>
            <dd className="mt-1 text-sm text-slate-900">
              {formatDate(rfq.submission_deadline)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Created
            </dt>
            <dd className="mt-1 text-sm text-slate-900">
              {formatDate(rfq.created_at)}
            </dd>
          </div>
        </dl>
      </Card>

      {user?.platform_role === "buyer" && rfq.visibility === "private" && (
        <Card className="p-4 sm:p-6">
          <h2 className="text-base font-semibold text-slate-950">
            Supplier invitations
          </h2>
          {suppliers.length > 0 ? (
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <select
                value={selectedSupplierId}
                onChange={(event) => setSelectedSupplierId(event.target.value)}
                className="h-10 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">Select a supplier organization</option>
                {suppliers
                  .filter(
                    (supplier) =>
                      supplier.verification_status === "approved" &&
                      !invitations.some(
                        (invitation) =>
                          invitation.supplier_organization_id === supplier.id
                      )
                  )
                  .map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </option>
                  ))}
              </select>
              <Button
                type="button"
                onClick={() => void inviteSupplier()}
                disabled={!selectedSupplierId}
                isLoading={isActing}
              >
                Invite supplier
              </Button>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500">
              No eligible supplier organizations are available.
            </p>
          )}
          {invitations.length > 0 && (
            <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
              {invitations.map((invitation) => (
                <div
                  key={invitation.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                >
                  <span className="font-medium text-slate-900">
                    {invitation.supplier_organization_name ||
                      `Supplier ${invitation.supplier_organization_id}`}
                  </span>
                  <StatusBadge status={invitation.status} />
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {isBuyer && (
      <Card className="p-4 sm:p-6">
        <h2 className="text-base font-semibold text-slate-950">
          RFQ activity
        </h2>
        {activity.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            No RFQ activity has been recorded.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
            {activity.map((entry) => (
              <div key={entry.id} className="py-3">
                <p className="text-sm font-medium text-slate-900">
                  {ACTIVITY_LABELS[entry.action] ?? entry.action}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {formatDate(entry.created_at)}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>
      )}

      <Card className="overflow-hidden">
        <div className="p-4 sm:p-6">
          <h2 className="text-base font-semibold text-slate-950">
            Requested items
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {rfq.items?.length ?? 0}{" "}
            {(rfq.items?.length ?? 0) === 1 ? "item" : "items"}
          </p>
        </div>

        {!rfq.items || rfq.items.length === 0 ? (
          <div className="border-t border-slate-100 p-4 sm:p-6">
            <EmptyState
              title="No requested items"
              description="This RFQ does not contain any item records."
            />
          </div>
        ) : (
          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {rfq.items.map((item, index) => (
              <div key={item.id} className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6">
                <div className="sm:col-span-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Item {index + 1}
                  </p>
                  <h3 className="mt-1 text-sm font-semibold text-slate-950">
                    {item.product_name ||
                      (item.product_id
                        ? `Product reference ${item.product_id}`
                        : "Unnamed product")}
                  </h3>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Required quantity
                  </p>
                  <p className="mt-1 text-sm text-slate-900">
                    {item.required_quantity}
                    {item.unit ? ` ${item.unit}` : ""}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Unit
                  </p>
                  <p className="mt-1 text-sm text-slate-900">
                    {item.unit || "Not provided"}
                  </p>
                </div>
                {item.specifications && (
                  <div className="sm:col-span-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Specifications
                    </p>
                    <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                      {formatSpecifications(item.specifications)}
                    </pre>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {confirming && (
        <ConfirmationDialog
          open
          onClose={() => {
            if (!isActing) setConfirming(null);
          }}
          onConfirm={() => void runLifecycle(confirming)}
          isLoading={isActing}
          destructive={confirming !== "publish"}
          cancelLabel="Go back"
          {...CONFIRMATIONS[confirming]}
        />
      )}
    </div>
  );
}
