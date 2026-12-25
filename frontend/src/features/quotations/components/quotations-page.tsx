"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { ApiError } from "@/lib/api/api-error";
import { getMyOrganizations } from "@/features/organizations/services/verification.service";
import {
  getNotifications,
  getRfqById,
  markNotificationRead,
  updateRfqInvitation,
} from "@/features/rfqs/services/rfq.service";
import {
  acceptQuotation,
  compareRfqQuotations,
  createQuotation,
  createQuotationRevision,
  getQuotation,
  getRfqQuotationDecisions,
  getSupplierQuotationForRfq,
  listRfqQuotations,
  patchQuotationVersion,
  rejectQuotation,
  submitQuotationVersion,
  withdrawQuotationVersion,
} from "@/features/quotations/services/quotation.service";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/common/status-badge";
import { LoadingState } from "@/components/common/loading-state";
import { ErrorState } from "@/components/common/error-state";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import type { OrganizationMembership } from "@/types/organization";
import type { Rfq } from "@/types/rfq";
import type {
  CreateQuotationItemPayload,
  QuotationComparison,
  QuotationDecision,
  QuotationDetail,
  QuotationVersion,
  RfqQuotationSummary,
} from "@/types/quotation";

function formatDate(value: string | null): string {
  if (!value) return "Not provided";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Invalid date" : date.toLocaleString();
}

interface SupplierInvitationView {
  notificationId: string;
  invitationId: string;
  rfqId: string;
  supplierOrganizationId: string;
  message: string;
  createdAt: string;
}

// Notification payloads are free-form JSON, so check a value before using it.
function payloadString(
  payload: Record<string, unknown> | null,
  key: string
): string | null {
  const value = payload?.[key];
  return typeof value === "string" ? value : null;
}

function validateQuotationItems(items: CreateQuotationItemPayload[]): string | null {
  if (items.length === 0) return "Add at least one quotation item.";
  for (const item of items) {
    if (!Number.isFinite(item.offered_quantity) || item.offered_quantity <= 0) {
      return "Offered quantity must be greater than zero.";
    }
    if (!Number.isFinite(item.unit_price) || item.unit_price < 0) {
      return "Unit price must be zero or greater.";
    }
    if (!/^[A-Za-z]{3}$/.test(item.currency)) {
      return "Each item currency must be a three-letter code.";
    }
  }
  return null;
}

// The latest version that was sent to the buyer. Drafts are still private.
function getCurrentVersion(quotation: QuotationDetail) {
  return quotation.versions
    .filter((version) => version.status !== "draft")
    .at(-1);
}

function describeOutcome(
  rfqStatus: string,
  version: QuotationVersion | undefined
): string {
  if (version?.decision === "accepted") {
    return "Your quotation was accepted. The buyer awarded you this RFQ.";
  }
  if (version?.decision === "rejected") {
    return "Your quotation was rejected.";
  }
  if (rfqStatus === "awarded") {
    return "This RFQ was awarded to another supplier.";
  }
  return `This RFQ is ${rfqStatus}. No quotation was accepted.`;
}

// Read-only view for suppliers once quoting has ended. It shows the version the
// buyer decided on, not a revision that was never submitted.
function ClosedRfqSummary({
  rfq,
  quotation,
}: {
  rfq: Rfq;
  quotation: QuotationDetail | null;
}) {
  const version = quotation ? getCurrentVersion(quotation) : undefined;
  if (!version) {
    return (
      <EmptyState
        title="No submitted quotation"
        description={`This RFQ is ${rfq.status}, and this organization did not submit a quotation.`}
      />
    );
  }
  const accepted = version.decision === "accepted";
  return (
    <div className="space-y-4">
      <p
        role="status"
        className={`rounded-lg border px-4 py-3 text-sm ${
          accepted
            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
            : "border-slate-200 bg-slate-50 text-slate-700"
        }`}
      >
        {describeOutcome(rfq.status, version)}
      </p>
      <div>
        <h3 className="text-sm font-semibold text-slate-900">
          Your quotation (version {version.version_number})
        </h3>
        <p className="text-xs text-slate-500">
          Submitted {formatDate(version.submitted_at)} · Valid until{" "}
          {version.valid_until?.slice(0, 10) || "not provided"}
        </p>
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500">
            <tr>
              {["Item", "Quantity", "Unit price", "Tax", "Lead time"].map((label) => (
                <th key={label} scope="col" className="px-3 py-2 font-medium">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {(version.items || []).map((item) => (
              <tr key={item.id}>
                <td className="px-3 py-2">
                  {rfq.items?.find((rfqItem) => String(rfqItem.id) === String(item.rfq_item_id))
                    ?.product_name || `RFQ item ${item.rfq_item_id}`}
                </td>
                <td className="px-3 py-2">{Number(item.offered_quantity).toLocaleString()}</td>
                <td className="px-3 py-2">{item.currency} {Number(item.unit_price).toLocaleString()}</td>
                <td className="px-3 py-2">{Number(item.tax_percent ?? 0)}%</td>
                <td className="px-3 py-2">
                  {item.lead_time_days === null ? "Not provided" : `${item.lead_time_days} days`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {version.notes && <p className="text-sm text-slate-600">Notes: {version.notes}</p>}
    </div>
  );
}

// One page for both sides: suppliers write and submit offers, buyers compare and
// decide. The platform role picks the view. ?rfqId= opens an RFQ directly.
export default function QuotationsPage() {
  const { user } = useAuth();
  const [organizations, setOrganizations] = useState<OrganizationMembership[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [rfqId, setRfqId] = useState("");
  const [loadedRfqId, setLoadedRfqId] = useState<string | null>(null);
  const [rfq, setRfq] = useState<Rfq | null>(null);
  const [quotation, setQuotation] = useState<QuotationDetail | null>(null);
  const [buyerList, setBuyerList] = useState<RfqQuotationSummary[]>([]);
  const [comparisons, setComparisons] = useState<QuotationComparison[]>([]);
  const [decisions, setDecisions] = useState<QuotationDecision[]>([]);
  const [items, setItems] = useState<CreateQuotationItemPayload[]>([]);
  const [notes, setNotes] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [reason, setReason] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isActing, setIsActing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [supplierInvitations, setSupplierInvitations] = useState<SupplierInvitationView[]>([]);
  // Numbers each load, so a slow earlier response cannot replace a newer one.
  const supplierLoadSequence = useRef(0);
  // The RFQ from the link, opened once when the organization is known.
  const linkedRfqId = useRef<string | null>(null);

  // Fills the form from the latest version of an existing quotation.
  const restoreQuotation = useCallback((
    result: QuotationDetail,
    loadedRfq: Rfq
  ) => {
    const latestVersion = result.versions[result.versions.length - 1];
    if (!latestVersion?.items) {
      throw new Error("Quotation version items are unavailable.");
    }
    if (loadedRfq.id !== result.rfq_id) {
      throw new Error("Quotation does not belong to the requested RFQ.");
    }
    setQuotation(result);
    setNotes(latestVersion.notes || "");
    setValidUntil(latestVersion.valid_until?.slice(0, 10) || "");
    setItems(latestVersion.items.map((item) => ({
      rfq_item_id: item.rfq_item_id,
      offered_quantity: item.offered_quantity,
      unit_price: item.unit_price,
      currency: item.currency,
      tax_percent: item.tax_percent ?? 0,
      lead_time_days: item.lead_time_days,
    })));
  }, []);

  const loadOrganizations = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await getMyOrganizations();
      setOrganizations(result);
      const requiredRole = user?.platform_role === "supplier" ? "supplier" : "buyer";
      const eligible = result.filter((organization) =>
        organization.verifications.some(
          (verification) =>
            verification.role_type === requiredRole &&
            verification.status === "approved"
        )
      );
      setOrganizationId((current) =>
        eligible.some((organization) => organization.id === current)
          ? current
          : eligible[0]?.id || ""
      );
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load organizations.");
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  // Unread invitation notifications are the pending invitations.
  const loadSupplierInvitations = useCallback(async (
    selectedOrganizationId = organizationId
  ) => {
    if (user?.platform_role !== "supplier" || !selectedOrganizationId) return;
    try {
      const notifications = await getNotifications();
      setSupplierInvitations(
        notifications
          .filter((notification) =>
            notification.type === "rfq.invitation" &&
            notification.read_at === null
          )
          .flatMap((notification) => {
            const rfqId = payloadString(notification.payload, "rfqId");
            const invitationId = payloadString(notification.payload, "invitationId");
            const supplierOrganizationId =
              payloadString(notification.payload, "supplierOrganizationId");
            if (
              !rfqId ||
              !invitationId ||
              supplierOrganizationId !== String(selectedOrganizationId)
            ) {
              return [];
            }
            return [{
              notificationId: String(notification.id),
              invitationId,
              rfqId,
              supplierOrganizationId,
              message: notification.message,
              createdAt: notification.created_at,
            }];
          })
      );
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load supplier invitations.");
    }
  }, [organizationId, user?.platform_role]);

  useEffect(() => {
    void Promise.resolve().then(() => loadOrganizations());
  }, [loadOrganizations]);

  useEffect(() => {
    if (user?.platform_role === "supplier" && organizationId) {
      void Promise.resolve().then(() => loadSupplierInvitations(organizationId));
    }
  }, [loadSupplierInvitations, organizationId, user?.platform_role]);

  const loadSupplierRfq = useCallback(async (
    requestedRfqId = rfqId,
    selectedOrganizationId = organizationId
  ) => {
    const normalizedRfqId = requestedRfqId.trim();
    if (!/^[1-9]\d*$/.test(normalizedRfqId)) {
      setError("Enter a valid RFQ ID.");
      return;
    }
    if (!selectedOrganizationId) {
      setError("Select an approved supplier organization.");
      return;
    }
    const sequence = ++supplierLoadSequence.current;
    setIsLoading(true);
    setError(null);
    setNotice(null);
    setRfq(null);
    setQuotation(null);
    setItems([]);
    try {
      const [loadedRfq, existingQuotation] = await Promise.all([
        getRfqById(normalizedRfqId),
        getSupplierQuotationForRfq(normalizedRfqId, selectedOrganizationId),
      ]);
      if (sequence !== supplierLoadSequence.current) return;
      setRfq(loadedRfq);
      if (existingQuotation) {
        restoreQuotation(existingQuotation, loadedRfq);
        if (loadedRfq.status === "published") {
          setNotice("Existing quotation restored.");
        }
      } else {
        setNotes("");
        setValidUntil("");
        setItems((loadedRfq.items || []).map((item) => ({
          rfq_item_id: item.id,
          offered_quantity: item.required_quantity,
          unit_price: 0,
          currency: loadedRfq.currency,
          tax_percent: 0,
          lead_time_days: null,
        })));
      }
    } catch (loadError) {
      if (sequence !== supplierLoadSequence.current) return;
      setError(loadError instanceof Error ? loadError.message : "Unable to load the RFQ.");
    } finally {
      if (sequence === supplierLoadSequence.current) {
        setIsLoading(false);
      }
    }
  }, [organizationId, restoreQuotation, rfqId]);

  useEffect(() => {
    const requestedRfqId = new URLSearchParams(window.location.search).get("rfqId");
    if (requestedRfqId && /^[1-9]\d*$/.test(requestedRfqId)) {
      linkedRfqId.current = requestedRfqId;
      void Promise.resolve().then(() => setRfqId(requestedRfqId));
    }
  }, []);

  useEffect(() => {
    if (
      user?.platform_role !== "supplier" ||
      !organizationId ||
      !linkedRfqId.current
    ) return;
    const requestedRfqId = linkedRfqId.current;
    linkedRfqId.current = null;
    void loadSupplierRfq(requestedRfqId, organizationId);
  }, [loadSupplierRfq, organizationId, user?.platform_role]);

  async function createDraft() {
    if (!rfq || !organizationId) return;
    const validationError = validateQuotationItems(items);
    if (validationError) {
      setError(validationError);
      return;
    }
    setIsActing(true);
    setError(null);
    setNotice(null);
    try {
      const result = await createQuotation(rfq.id, {
        supplier_organization_id: organizationId,
        notes: notes || undefined,
        valid_until: validUntil || undefined,
        items,
      });
      setQuotation(result);
      setNotice("Quotation draft created.");
    } catch (actionError) {
      // Created meanwhile, in another tab or by a colleague: open that one.
      if (
        actionError instanceof ApiError &&
        actionError.errorCode === "QUOTATION_EXISTS"
      ) {
        try {
          const existing = await getSupplierQuotationForRfq(rfq.id, organizationId);
          if (existing) {
            restoreQuotation(existing, rfq);
            setNotice("Existing quotation restored.");
            return;
          }
        } catch (recoveryError) {
          setError(
            recoveryError instanceof Error
              ? recoveryError.message
              : "Unable to restore the existing quotation."
          );
          return;
        }
      }
      setError(actionError instanceof Error ? actionError.message : "Unable to create the quotation.");
    } finally {
      setIsActing(false);
    }
  }

  async function refreshQuotation(id: string) {
    const result = await getQuotation(id);
    setQuotation(result);
  }

  async function submitDraft(versionId: string) {
    if (!quotation) return;
    setIsActing(true);
    setError(null);
    setNotice(null);
    try {
      await submitQuotationVersion(quotation.id, versionId);
      await refreshQuotation(quotation.id);
      setNotice("Quotation submitted.");
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Unable to submit the quotation.");
    } finally {
      setIsActing(false);
    }
  }

  async function withdrawDraft(versionId: string) {
    if (!quotation) return;
    setIsActing(true);
    setError(null);
    setNotice(null);
    try {
      await withdrawQuotationVersion(quotation.id, versionId);
      await refreshQuotation(quotation.id);
      setNotice("Quotation withdrawn.");
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Unable to withdraw the quotation.");
    } finally {
      setIsActing(false);
    }
  }

  async function reviseQuotation() {
    if (!quotation) return;
    const validationError = validateQuotationItems(items);
    if (validationError) {
      setError(validationError);
      return;
    }
    setIsActing(true);
    setError(null);
    setNotice(null);
    try {
      await createQuotationRevision(quotation.id, {
        notes: notes.trim() || null,
        valid_until: validUntil || null,
        items,
      });
      await refreshQuotation(quotation.id);
      setNotice("Quotation revision created.");
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Unable to create a revision.");
    } finally {
      setIsActing(false);
    }
  }

  async function saveDraft(versionId: string) {
    if (!quotation) return;
    const validationError = validateQuotationItems(items);
    if (validationError) {
      setError(validationError);
      return;
    }
    setIsActing(true);
    setError(null);
    setNotice(null);
    try {
      await patchQuotationVersion(quotation.id, versionId, {
        notes: notes.trim() || null,
        valid_until: validUntil || null,
        items,
      });
      await refreshQuotation(quotation.id);
      setNotice("Quotation draft saved.");
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Unable to save the draft.");
    } finally {
      setIsActing(false);
    }
  }

  async function respondToSupplierInvitation(
    invitation: SupplierInvitationView,
    status: "accepted" | "declined"
  ) {
    setIsActing(true);
    setError(null);
    setNotice(null);
    try {
      await updateRfqInvitation(invitation.rfqId, invitation.invitationId, status);
      // Unread invitations are listed as pending, so mark this one handled.
      await markNotificationRead(invitation.notificationId).catch(() => undefined);
      setSupplierInvitations((current) =>
        current.filter((entry) => entry.invitationId !== invitation.invitationId)
      );
      setNotice(
        status === "accepted"
          ? "Invitation accepted."
          : "Invitation declined."
      );
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Unable to update the invitation.");
    } finally {
      setIsActing(false);
    }
  }

  const loadBuyerData = useCallback(async () => {
    if (!rfqId.trim()) {
      setError("Enter an RFQ ID.");
      return;
    }
    setIsLoading(true);
    setError(null);
    setNotice(null);
    setBuyerList([]);
    setComparisons([]);
    setDecisions([]);
    try {
      const [list, comparison, decisionList] = await Promise.all([
        listRfqQuotations(rfqId.trim()),
        compareRfqQuotations(rfqId.trim()),
        getRfqQuotationDecisions(rfqId.trim()),
      ]);
      setBuyerList(list);
      setLoadedRfqId(rfqId.trim());
      setComparisons(comparison);
      setDecisions(decisionList);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load buyer quotation data.");
    } finally {
      setIsLoading(false);
    }
  }, [rfqId]);

  async function decideQuotation(
    quotationId: string,
    versionId: string,
    decision: "accept" | "reject"
  ) {
    setIsActing(true);
    setError(null);
    setNotice(null);
    try {
      if (decision === "accept") {
        await acceptQuotation(rfqId.trim(), quotationId, versionId, reason || undefined);
      } else {
        await rejectQuotation(rfqId.trim(), quotationId, versionId, reason || undefined);
      }
      await loadBuyerData();
      setNotice(`Quotation ${decision}ed.`);
    } catch (actionError) {
      // The offer changed while it was on screen: show the current ones instead.
      if (
        actionError instanceof ApiError &&
        [
          "QUOTATION_VERSION_NOT_LATEST",
          "QUOTATION_VERSION_NOT_SUBMITTED",
        ].includes(actionError.errorCode)
      ) {
        await loadBuyerData();
      }
      setError(actionError instanceof Error ? actionError.message : `Unable to ${decision} the quotation.`);
    } finally {
      setIsActing(false);
    }
  }

  if (isLoading && organizations.length === 0) {
    return <LoadingState label="Loading quotations..." />;
  }

  const supplierOrganizations = organizations.filter((organization) =>
    organization.verifications.some(
      (verification) =>
        verification.role_type === "supplier" &&
        verification.status === "approved"
    )
  );
  const buyerOrganizations = organizations.filter((organization) =>
    organization.verifications.some(
      (verification) =>
        verification.role_type === "buyer" &&
        verification.status === "approved"
    )
  );

  // The offer the buyer can act on; submitted versions before it were replaced.
  const currentVersion = quotation ? getCurrentVersion(quotation) : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Procurement workspace"
        title="Quotations"
        description="Create and manage supplier offers or review and decide on buyer quotations."
      />
      {error && (
        <ErrorState
          title="Quotation workflow unavailable"
          description={error}
          action={<Button type="button" variant="outline" onClick={user?.platform_role === "buyer" ? () => void loadBuyerData() : () => void loadOrganizations()}>Retry</Button>}
        />
      )}
      {notice && <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}

      {user?.platform_role === "supplier" ? (
        <div className="space-y-6">
          {supplierOrganizations.length === 0 ? (
            <EmptyState title="Approved supplier organization required" description="Associate an approved supplier organization before creating quotations." />
          ) : (
            <>
              <Card className="grid gap-4 p-4 sm:grid-cols-3 sm:p-5">
                <select
                  value={organizationId}
                  onChange={(event) => setOrganizationId(event.target.value)}
                  disabled={isLoading || isActing}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  {supplierOrganizations.map((organization) => (
                    <option key={organization.id} value={organization.id}>
                      {organization.name || "Unnamed organization"}
                    </option>
                  ))}
                </select>
                <Input value={rfqId} onChange={(event) => setRfqId(event.target.value)} placeholder="RFQ ID" disabled={isLoading || isActing} />
                <Button type="button" onClick={() => void loadSupplierRfq(rfqId, organizationId)} disabled={isLoading || isActing}>
                  Load RFQ
                </Button>
              </Card>

              <Card className="overflow-hidden">
                <div className="border-b border-slate-100 p-4">
                  <h2 className="font-semibold text-slate-900">Supplier invitations</h2>
                </div>
                {supplierInvitations.length === 0 ? (
                  <div className="p-4">
                    <EmptyState title="No pending invitations" description="Private RFQ invitations assigned to this organization will appear here." />
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {supplierInvitations.map((invitation) => (
                      <div key={invitation.invitationId} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="font-medium text-slate-900">RFQ {invitation.rfqId}</p>
                          <p className="text-sm text-slate-500">{invitation.message}</p>
                          <p className="text-xs text-slate-500">Received {formatDate(invitation.createdAt)}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                              setRfqId(invitation.rfqId);
                              void loadSupplierRfq(invitation.rfqId, organizationId);
                            }}
                            disabled={isActing || isLoading}
                          >
                            View RFQ
                          </Button>
                          <Button
                            type="button"
                            onClick={() => void respondToSupplierInvitation(invitation, "accepted")}
                            disabled={isActing}
                          >
                            Accept
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => void respondToSupplierInvitation(invitation, "declined")}
                            disabled={isActing}
                          >
                            Decline
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {rfq && (
                <Card className="space-y-5 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase text-slate-500">RFQ {rfq.id}</p>
                      <h2 className="text-lg font-semibold text-slate-900">{rfq.title}</h2>
                    </div>
                    <StatusBadge status={rfq.status} />
                  </div>
                  {rfq.status !== "published" ? (
                    <ClosedRfqSummary rfq={rfq} quotation={quotation} />
                  ) : (
                    <>
                      <div className="grid gap-4">
                        <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Quotation notes" disabled={isActing} />
                        <Input type="date" value={validUntil} onChange={(event) => setValidUntil(event.target.value)} aria-label="Valid until" disabled={isActing} />
                      </div>
                      <div className="space-y-3">
                        {items.map((item, index) => (
                          <div key={item.rfq_item_id} className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-4">
                            <p className="text-sm font-medium text-slate-700">{rfq.items?.find((rfqItem) => String(rfqItem.id) === String(item.rfq_item_id))?.product_name || `RFQ item ${item.rfq_item_id}`}</p>
                            <Input type="number" min="0.001" step="0.001" value={item.offered_quantity} onChange={(event) => setItems((current) => current.map((entry, entryIndex) => entryIndex === index ? { ...entry, offered_quantity: Number(event.target.value) } : entry))} placeholder="Quantity" disabled={isActing} />
                            <Input type="number" min="0" step="0.01" value={item.unit_price} onChange={(event) => setItems((current) => current.map((entry, entryIndex) => entryIndex === index ? { ...entry, unit_price: Number(event.target.value) } : entry))} placeholder="Unit price" disabled={isActing} />
                            <Input value={item.currency} maxLength={3} onChange={(event) => setItems((current) => current.map((entry, entryIndex) => entryIndex === index ? { ...entry, currency: event.target.value.toUpperCase() } : entry))} placeholder="Currency" disabled={isActing} />
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                  {!quotation ? (
                    rfq.status === "published" && (
                      <Button type="button" onClick={() => void createDraft()} disabled={isActing || items.length === 0}>Create draft quotation</Button>
                    )
                  ) : (
                    <div className="space-y-4">
                      <p className="text-sm text-slate-600">Quotation {quotation.id} · {quotation.supplier_organization_name}</p>
                      {quotation.versions.map((version) => (
                        <div key={version.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
                          <div>
                            <p className="font-medium text-slate-900">Version {version.version_number}</p>
                            <p className="text-xs text-slate-500">Updated {formatDate(version.created_at)}</p>
                          </div>
                          {version.status === "submitted" && version.id !== currentVersion?.id ? (
                            <span className="text-sm text-slate-500">Replaced by a later version</span>
                          ) : (
                            <StatusBadge status={version.decision || version.status} />
                          )}
                          <div className="flex gap-2">
                            {rfq.status === "published" && version.status === "draft" && (
                              <>
                                <Button type="button" variant="outline" onClick={() => void saveDraft(version.id)} disabled={isActing}>Save draft</Button>
                                <Button type="button" onClick={() => void submitDraft(version.id)} disabled={isActing}>Submit</Button>
                              </>
                            )}
                            {rfq.status === "published" && version.status === "submitted" && version.id === currentVersion?.id && !version.decision && (
                              <Button type="button" variant="outline" onClick={() => void withdrawDraft(version.id)} disabled={isActing}>Withdraw</Button>
                            )}
                          </div>
                        </div>
                      ))}
                      {rfq.status === "published" &&
                        quotation.versions[quotation.versions.length - 1]?.status === "submitted" &&
                        !quotation.versions[quotation.versions.length - 1]?.decision && (
                        <Button type="button" variant="outline" onClick={() => void reviseQuotation()} disabled={isActing}>Create revision</Button>
                      )}
                      {quotation.versions[quotation.versions.length - 1]?.status === "withdrawn" && (
                        <p className="text-sm text-slate-500">This quotation was withdrawn. It cannot be reopened for this RFQ.</p>
                      )}
                    </div>
                  )}
                </Card>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {buyerOrganizations.length === 0 ? (
            <EmptyState title="Buyer organization required" description="Associate an approved buyer organization before reviewing quotations." />
          ) : (
            <>
              <Card className="grid gap-4 p-4 sm:grid-cols-3 sm:p-5">
                <select
                  value={organizationId}
                  onChange={(event) => setOrganizationId(event.target.value)}
                  disabled={isLoading || isActing}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  {buyerOrganizations.map((organization) => (
                    <option key={organization.id} value={organization.id}>{organization.name || "Unnamed organization"}</option>
                  ))}
                </select>
                <Input value={rfqId} onChange={(event) => setRfqId(event.target.value)} placeholder="RFQ ID" disabled={isLoading || isActing} />
                <Button type="button" onClick={() => void loadBuyerData()} disabled={isLoading || isActing}>Load quotations</Button>
              </Card>
              {loadedRfqId === rfqId.trim() && buyerList.length === 0 && !isLoading && (
                <EmptyState title="No quotations" description="No supplier quotations have been received for this RFQ." />
              )}
              {comparisons.length > 0 && (
                <Card className="overflow-hidden">
                  <div className="border-b border-slate-100 p-4"><h2 className="font-semibold text-slate-900">Current offers</h2></div>
                  <div className="divide-y divide-slate-100">
                    {comparisons.map((comparison) => {
                      const versionDecision = decisions.find(
                        (decision) => decision.quotation_version_id === comparison.version_id
                      );
                      const hasAward = decisions.some(
                        (decision) => decision.decision === "accepted"
                      );
                      return (
                        <div key={comparison.version_id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <p className="font-medium text-slate-900">{comparison.supplier_organization_name}</p>
                            <p className="text-sm text-slate-500">Version {comparison.version_number} · {comparison.offered_item_count} items · Total {Number(comparison.estimated_total).toLocaleString()}</p>
                            <p className="text-xs text-slate-500">Submitted {formatDate(comparison.submitted_at)}</p>
                          </div>
                          {versionDecision ? (
                            <StatusBadge status={versionDecision.decision} />
                          ) : (
                            <div className="flex gap-2">
                              <Button type="button" onClick={() => void decideQuotation(comparison.quotation_id, comparison.version_id, "accept")} disabled={isActing || hasAward}>Accept</Button>
                              <Button type="button" variant="outline" onClick={() => void decideQuotation(comparison.quotation_id, comparison.version_id, "reject")} disabled={isActing || hasAward}>Reject</Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </Card>
              )}
              {buyerList.length > 0 && (
                <Card className="overflow-hidden">
                  <div className="border-b border-slate-100 p-4"><h2 className="font-semibold text-slate-900">Received quotations</h2></div>
                  <div className="divide-y divide-slate-100">
                    {buyerList.map((quotationEntry) => (
                      <div key={quotationEntry.id} className="flex items-center justify-between gap-3 p-4">
                        <div>
                          <p className="font-medium text-slate-900">{quotationEntry.supplier_organization_name}</p>
                          <p className="text-sm text-slate-500">{quotationEntry.latest_version ? `Version ${quotationEntry.latest_version.version_number}` : "No version"}</p>
                        </div>
                        {quotationEntry.latest_version && <StatusBadge status={quotationEntry.latest_version.status} />}
                      </div>
                    ))}
                  </div>
                </Card>
              )}
              {comparisons.length > 0 && (
                <Card className="p-4">
                  <Textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Optional decision reason" disabled={isActing} />
                </Card>
              )}
              {decisions.length > 0 && (
                <Card className="overflow-hidden">
                  <div className="border-b border-slate-100 p-4"><h2 className="font-semibold text-slate-900">Decision history</h2></div>
                  <div className="divide-y divide-slate-100">
                    {decisions.map((decision) => (
                      <div key={decision.id} className="p-4">
                        <div className="flex items-center gap-2"><StatusBadge status={decision.decision} /><span className="text-sm text-slate-600">{formatDate(decision.decided_at)}</span></div>
                        {decision.reason && <p className="mt-2 text-sm text-slate-600">{decision.reason}</p>}
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
