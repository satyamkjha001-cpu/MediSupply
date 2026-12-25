"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Alert } from "@/components/common/alert";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { LoadingState } from "@/components/common/loading-state";
import { StatusBadge } from "@/components/common/status-badge";
import { FormField } from "@/components/forms/form-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  calculateTotals,
  errorMessage,
  formatDateTime,
  formatDay,
  formatMoney,
  isPast,
} from "@/features/quotations/quotation-utils";
import {
  acceptQuotation,
  compareRfqQuotations,
  getQuotation,
  getRfqQuotationDecisions,
  listRfqQuotations,
  rejectQuotation,
} from "@/features/quotations/services/quotation.service";
import { getRfqById } from "@/features/rfqs/services/rfq.service";
import { ApiError } from "@/lib/api/api-error";
import type {
  QuotationComparison,
  QuotationDecision,
  QuotationItem,
  RfqQuotationSummary,
} from "@/types/quotation";
import type { Rfq } from "@/types/rfq";
import { QuotationItemsTable } from "./quotation-items-table";

interface Offer extends QuotationComparison {
  items: QuotationItem[];
  isExpired: boolean;
  decision?: QuotationDecision;
}

interface ReviewData {
  rfq: Rfq;
  offers: Offer[];
  /** Suppliers whose latest quotation was withdrawn. */
  withdrawn: RfqQuotationSummary[];
}

async function loadReview(rfqId: string): Promise<ReviewData> {
  const [rfq, comparisons, received, decisions] = await Promise.all([
    getRfqById(rfqId),
    compareRfqQuotations(rfqId),
    listRfqQuotations(rfqId),
    getRfqQuotationDecisions(rfqId),
  ]);
  // The comparison has totals only, so fetch the prices behind each offer.
  const details = await Promise.all(
    comparisons.map((comparison) => getQuotation(comparison.quotation_id))
  );
  return {
    rfq,
    offers: comparisons.map((comparison, index) => ({
      ...comparison,
      items:
        details[index].versions.find(
          (version) => version.id === comparison.version_id
        )?.items ?? [],
      isExpired: isPast(comparison.valid_until),
      decision: decisions.find(
        (decision) => decision.quotation_version_id === comparison.version_id
      ),
    })),
    withdrawn: received.filter(
      (entry) => entry.latest_version?.status === "withdrawn"
    ),
  };
}

function totalText(offer: Offer): string {
  return calculateTotals(offer.items)
    .map((total) => formatMoney(total.total, total.currency))
    .join(" + ");
}

// The lowest price means something only when every offer covers the whole RFQ in
// the same currency. Otherwise nothing is highlighted.
function findLowestOffer(rfq: Rfq, offers: Offer[]): string | null {
  const open = offers.filter((offer) => !offer.decision && !offer.isExpired);
  if (open.length < 2) return null;
  const isComparable = open.every((offer) =>
    (rfq.items ?? []).every((rfqItem) =>
      offer.items.some(
        (item) =>
          String(item.rfq_item_id) === String(rfqItem.id) &&
          item.offered_quantity === Number(rfqItem.required_quantity) &&
          item.currency === open[0].items[0]?.currency
      )
    )
  );
  if (!isComparable) return null;
  return open.reduce((lowest, offer) =>
    calculateTotals(offer.items)[0].total < calculateTotals(lowest.items)[0].total
      ? offer
      : lowest
  ).version_id;
}

export function BuyerQuotations({
  rfqId,
  onAwarded,
}: {
  rfqId: string;
  onAwarded: () => void;
}) {
  const [data, setData] = useState<ReviewData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [order, setOrder] = useState<{ id: string; order_number: string } | null>(null);
  const [pending, setPending] = useState<{ offer: Offer; decision: "accept" | "reject" } | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await loadReview(rfqId));
      setError(null);
    } catch (loadError) {
      setError(errorMessage(loadError, "Unable to load the quotations."));
    }
  }, [rfqId]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  async function decide(reason: string) {
    if (!pending) return;
    const { offer, decision } = pending;
    setActionError(null);
    setNotice(null);
    try {
      if (decision === "accept") {
        const result = await acceptQuotation(rfqId, offer.quotation_id, offer.version_id, reason || undefined);
        setOrder(result.purchase_order);
        onAwarded();
      } else {
        await rejectQuotation(rfqId, offer.quotation_id, offer.version_id, reason || undefined);
        setNotice(`You rejected the quotation from ${offer.supplier_organization_name}.`);
      }
      await load();
    } catch (decisionError) {
      // The offer changed while it was on screen: show the current ones instead.
      if (decisionError instanceof ApiError && decisionError.statusCode === 409) {
        await load();
      }
      setActionError(errorMessage(decisionError, `Unable to ${decision} the quotation.`));
    } finally {
      setPending(null);
    }
  }

  if (error) {
    return (
      <ErrorState
        title="Quotations unavailable"
        description={error}
        action={<Button variant="outline" onClick={() => void load()}>Retry</Button>}
      />
    );
  }
  if (!data) return <LoadingState label="Loading quotations..." />;

  const { rfq, offers, withdrawn } = data;
  const canDecide = rfq.status === "published";
  const lowestOfferId = canDecide ? findLowestOffer(rfq, offers) : null;

  return (
    <div className="space-y-4">
      {order && (
        <Alert tone="success">
          Quotation accepted. Purchase order{" "}
          <Link href={`/dashboard/orders/${order.id}`} className="font-semibold underline">
            {order.order_number}
          </Link>{" "}
          was created.
        </Alert>
      )}
      {notice && <Alert tone="success">{notice}</Alert>}
      {actionError && <Alert tone="error">{actionError}</Alert>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-950">
            <Link href={`/dashboard/rfqs/${rfq.id}`} className="hover:text-teal-700 hover:underline">
              {rfq.title}
            </Link>
          </h2>
          <p className="text-sm text-slate-600">
            {offers.length} {offers.length === 1 ? "offer" : "offers"} · Deadline{" "}
            {rfq.submission_deadline ? formatDateTime(rfq.submission_deadline) : "not set"}
          </p>
        </div>
        <StatusBadge status={rfq.status} />
      </div>

      {offers.length === 0 && (
        <EmptyState
          title="No offers to compare"
          description={
            canDecide
              ? "You will be notified when a supplier submits a quotation."
              : `This RFQ is ${rfq.status} and has no open offers.`
          }
        />
      )}

      {offers.map((offer) => {
        const requestedCount = rfq.items?.length ?? 0;
        return (
          <Card key={offer.version_id} className="p-4 sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-slate-950">{offer.supplier_organization_name}</h3>
                  {offer.version_id === lowestOfferId && <Badge variant="teal">Lowest total</Badge>}
                  {offer.isExpired && <Badge variant="warning">Expired</Badge>}
                  {offer.offered_item_count < requestedCount && (
                    <Badge variant="warning">
                      {offer.offered_item_count} of {requestedCount} items
                    </Badge>
                  )}
                </div>
                <p className="mt-1 text-xl font-semibold tabular-nums text-slate-950">{totalText(offer)}</p>
                <p className="mt-1 text-xs text-slate-500">
                  Including tax · Version {offer.version_number} · Submitted {formatDay(offer.submitted_at)}
                  {offer.valid_until && ` · Valid until ${formatDay(offer.valid_until)}`}
                </p>
              </div>
              {offer.decision ? (
                <StatusBadge status={offer.decision.decision} />
              ) : (
                canDecide && (
                  <div className="flex shrink-0 gap-2">
                    {!offer.isExpired && (
                      <Button
                        onClick={() => setPending({ offer, decision: "accept" })}
                        aria-label={`Accept quotation from ${offer.supplier_organization_name}`}
                      >
                        Accept
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      onClick={() => setPending({ offer, decision: "reject" })}
                      aria-label={`Reject quotation from ${offer.supplier_organization_name}`}
                    >
                      Reject
                    </Button>
                  </div>
                )
              )}
            </div>
            {canDecide && offer.isExpired && !offer.decision && (
              <p className="mt-3 text-sm text-amber-900">
                This price has expired and cannot be accepted. The supplier needs to submit a new
                version.
              </p>
            )}
            {offer.decision?.reason && (
              <p className="mt-3 text-sm text-slate-600">Your reason: {offer.decision.reason}</p>
            )}
            <details className="group mt-4" open={offers.length === 1 || undefined}>
              <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded text-sm font-medium text-teal-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
                Prices and notes
                <ChevronDown aria-hidden="true" className="h-4 w-4 transition-transform group-open:rotate-180" />
              </summary>
              <div className="mt-3 space-y-3">
                <QuotationItemsTable items={offer.items} rfqItems={rfq.items} />
                {offer.notes && <p className="text-sm text-slate-700">Notes: {offer.notes}</p>}
              </div>
            </details>
          </Card>
        );
      })}

      {withdrawn.length > 0 && (
        <p className="text-sm text-slate-600">
          Withdrawn: {withdrawn.map((entry) => entry.supplier_organization_name).join(", ")}
        </p>
      )}

      {pending && (
        <DecisionDialog
          offer={pending.offer}
          decision={pending.decision}
          onClose={() => setPending(null)}
          onConfirm={decide}
        />
      )}
    </div>
  );
}

function DecisionDialog({
  offer,
  decision,
  onClose,
  onConfirm,
}: {
  offer: Offer;
  decision: "accept" | "reject";
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const isAccept = decision === "accept";

  return (
    <Dialog
      open
      onClose={() => {
        if (!isSaving) onClose();
      }}
      role="alertdialog"
      title={isAccept ? "Accept this quotation?" : "Reject this quotation?"}
      description={
        isAccept
          ? `This awards the RFQ to ${offer.supplier_organization_name} for ${totalText(offer)} and creates a purchase order. It cannot be undone.`
          : `${offer.supplier_organization_name} will be told, and cannot send a new version for this RFQ. It cannot be undone.`
      }
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          setIsSaving(true);
          void onConfirm(reason.trim());
        }}
      >
        <FormField label="Reason (optional)" htmlFor="decision-reason" hint="Only your organization can see this.">
          <Textarea
            id="decision-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            disabled={isSaving}
          />
        </FormField>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Go back
          </Button>
          <Button type="submit" variant={isAccept ? "primary" : "danger"} isLoading={isSaving}>
            {isAccept ? "Accept quotation" : "Reject quotation"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
