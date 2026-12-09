"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { FormError } from "@/components/forms/form-error";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { adminNavItems } from "@/config/navigation";
import { useAuth } from "@/contexts/auth-context";
import {
  getPendingVerifications,
  getVerificationDetails,
  getVerificationDocumentHref,
  reviewVerification,
} from "@/features/organizations/services/verification.service";
import type {
  PendingVerification,
  VerificationDetails,
} from "@/types/organization";

export default function OrganizationVerificationsPage() {
  const router = useRouter();
  const { status, user, error: authError } = useAuth();
  const [applications, setApplications] = useState<PendingVerification[]>([]);
  const [selected, setSelected] = useState<PendingVerification | null>(null);
  const [detailsEntry, setDetailsEntry] = useState<{
    verificationId: string;
    value: VerificationDetails;
  } | null>(null);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login?redirect=%2Fadmin%2Fverifications");
    }
  }, [router, status]);

  const loadQueue = useCallback(async () => {
    try {
      const queue = await getPendingVerifications();
      setError(null);
      setApplications(queue);
      setSelected((current) =>
        current
          ? queue.find(
              (application) =>
                application.verification_id === current.verification_id
            ) ?? null
          : queue[0] ?? null
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load the verification queue."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "authenticated" && user?.platform_role === "admin") {
      let active = true;
      void getPendingVerifications()
        .then((queue) => {
          if (!active) return;
          setApplications(queue);
          setSelected((current) =>
            current
              ? queue.find(
                  (application) =>
                    application.verification_id === current.verification_id
                ) ?? null
              : queue[0] ?? null
          );
          setError(null);
        })
        .catch((requestError: unknown) => {
          if (active) {
            setError(
              requestError instanceof Error
                ? requestError.message
                : "Unable to load the verification queue."
            );
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });

      return () => {
        active = false;
      };
    }

    return undefined;
  }, [status, user?.platform_role]);

  useEffect(() => {
    let active = true;
    if (!selected) return () => {
      active = false;
    };

    void getVerificationDetails(selected.organization_id, selected.role_type)
      .then((result) => {
        if (active) {
          setDetailsEntry({
            verificationId: selected.verification_id,
            value: result,
          });
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load application details."
          );
        }
      });
    return () => {
      active = false;
    };
  }, [selected]);

  const details =
    selected && detailsEntry?.verificationId === selected.verification_id
      ? detailsEntry.value
      : null;

  async function handleReview(decision: "approved" | "rejected") {
    if (!selected) return;
    if (decision === "rejected" && reason.trim().length < 10) {
      setError("Enter a rejection reason of at least 10 characters.");
      return;
    }

    setReviewing(true);
    setError(null);
    setNotice(null);
    try {
      await reviewVerification(
        selected.organization_id,
        selected.role_type,
        decision,
        decision === "rejected" ? reason.trim() : undefined
      );
      setNotice(
        decision === "approved"
          ? "Organization verification approved."
          : "Organization verification rejected. The organization can resubmit documents."
      );
      setReason("");
      setSelected(null);
      await loadQueue();
    } catch (reviewError) {
      setError(
        reviewError instanceof Error
          ? reviewError.message
          : "The verification decision could not be saved."
      );
    } finally {
      setReviewing(false);
    }
  }

  if (status === "loading") {
    return <p className="p-8 text-sm text-slate-500">Restoring your session...</p>;
  }

  if (status === "error") {
    return (
      <DashboardShell navItems={adminNavItems} title="Organization Verification">
        <FormError message={authError?.message ?? "Unable to verify your session."} />
      </DashboardShell>
    );
  }

  if (status !== "authenticated") {
    return <p className="p-8 text-sm text-slate-500">Redirecting to sign in...</p>;
  }

  if (user?.platform_role !== "admin") {
    return (
      <DashboardShell navItems={adminNavItems} title="Organization Verification">
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
          Administrator access is required to review organization applications.
        </div>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell navItems={adminNavItems} title="Organization Verification">
      <div className="space-y-7">
        <PageHeader
          eyebrow="Administration"
          title="Organization verification"
          description="Review pending buyer and supplier applications, inspect private supporting documents, and record a decision."
          actions={
            <Button type="button" variant="outline" onClick={() => void loadQueue()}>
              Refresh queue
            </Button>
          }
        />
        <FormError message={error} />
        {notice && (
          <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            {notice}
          </p>
        )}

        {loading ? (
          <p role="status" className="text-sm text-slate-500">Loading pending applications...</p>
        ) : applications.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-slate-600">
              No pending organization applications.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 xl:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.5fr)]">
            <section aria-label="Pending applications" className="space-y-3">
              {applications.map((application) => (
                <button
                  key={application.verification_id}
                  type="button"
                  onClick={() => setSelected(application)}
                  aria-pressed={selected?.verification_id === application.verification_id}
                  className="w-full rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-teal-400 aria-pressed:border-teal-600 aria-pressed:ring-2 aria-pressed:ring-teal-100"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{application.organization_name}</p>
                      <p className="mt-1 text-sm capitalize text-slate-600">
                        {application.role_type} · {application.document_count} document(s)
                      </p>
                    </div>
                    <StatusBadge status={application.status} />
                  </div>
                  <p className="mt-2 text-xs text-slate-500">{application.organization_email}</p>
                </button>
              ))}
            </section>

            {selected && (
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <CardTitle>{details?.organization_name ?? selected.organization_name}</CardTitle>
                      <p className="mt-1 text-sm capitalize text-slate-500">
                        {selected.role_type} application
                      </p>
                    </div>
                    <StatusBadge status={details?.status ?? selected.status} />
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  {details ? (
                    <>
                      <dl className="grid gap-3 text-sm sm:grid-cols-2">
                        <div>
                          <dt className="text-slate-500">Organization email</dt>
                          <dd className="font-medium text-slate-900">{details.organization_email}</dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Phone</dt>
                          <dd className="font-medium text-slate-900">{details.organization_phone || "Not provided"}</dd>
                        </div>
                        <div className="sm:col-span-2">
                          <dt className="text-slate-500">Address</dt>
                          <dd className="font-medium text-slate-900">{details.organization_address || "Not provided"}</dd>
                        </div>
                      </dl>

                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">Submitted documents</h3>
                        {details.documents.length ? (
                          <ul className="mt-2 divide-y divide-slate-100">
                            {details.documents.map((document) => (
                              <li key={document.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                                <a
                                  href={getVerificationDocumentHref(
                                    details.organization_id,
                                    details.role_type,
                                    document.id
                                  )}
                                  className="font-medium text-teal-700 hover:underline"
                                >
                                  {document.original_filename}
                                </a>
                                <span className="text-xs text-slate-500">
                                  {document.mime_type} · {document.file_size
                                    ? `${(document.file_size / (1024 * 1024)).toFixed(2)} MB`
                                    : "size unavailable"}
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-2 text-sm text-amber-700">
                            No documents are available. Approval remains blocked until at least one valid document is submitted.
                          </p>
                        )}
                      </div>

                      <div className="space-y-3 border-t border-slate-100 pt-5">
                        <label htmlFor="rejection-reason" className="block text-sm font-medium text-slate-800">
                          Rejection reason
                        </label>
                        <Textarea
                          id="rejection-reason"
                          value={reason}
                          onChange={(event) => setReason(event.target.value)}
                          maxLength={1000}
                          placeholder="Explain what needs to be corrected (10-1000 characters)."
                          disabled={reviewing}
                        />
                        <div className="flex flex-wrap gap-3">
                          <Button
                            type="button"
                            onClick={() => void handleReview("approved")}
                            isLoading={reviewing}
                            disabled={details.documents.length === 0}
                          >
                            Approve application
                          </Button>
                          <Button
                            type="button"
                            variant="danger"
                            onClick={() => void handleReview("rejected")}
                            isLoading={reviewing}
                            disabled={reason.trim().length < 10}
                          >
                            Reject application
                          </Button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <p role="status" className="text-sm text-slate-500">Loading application details...</p>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
