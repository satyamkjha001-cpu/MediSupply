"use client";

import { useEffect, useRef, useState } from "react";

import { FormField } from "@/components/forms/form-field";
import { FormError } from "@/components/forms/form-error";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getVerificationDocumentHref, getVerificationDocuments, uploadVerificationDocument } from "@/features/organizations/services/verification.service";
import type {
  Organization,
  OrganizationVerificationSummary,
  VerificationDocument,
} from "@/types/organization";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);

function formatBytes(bytes: number | null): string {
  if (bytes === null) return "Size unavailable";
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function VerificationCard({
  organization,
  verification,
  onUpdated,
}: {
  organization: Organization;
  verification: OrganizationVerificationSummary;
  onUpdated: () => Promise<void>;
}) {
  const [documents, setDocuments] = useState<VerificationDocument[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getVerificationDocuments(organization.id, verification.role_type)
      .then((result) => {
        if (active) {
          setDocuments(result);
          setError(null);
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load verification documents."
          );
        }
      })
      .finally(() => {
        if (active) setLoadingDocuments(false);
      });

    return () => {
      active = false;
    };
  }, [organization.id, verification.document_count, verification.role_type]);

  async function handleUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!selectedFile) {
      setError("Choose a document to upload.");
      return;
    }
    if (!ACCEPTED_TYPES.has(selectedFile.type)) {
      setError("Upload a PDF, JPEG, or PNG file.");
      return;
    }
    if (selectedFile.size === 0 || selectedFile.size > MAX_FILE_SIZE) {
      setError("The document must be between 1 byte and 10 MB.");
      return;
    }

    setUploading(true);
    try {
      await uploadVerificationDocument(
        organization.id,
        verification.role_type,
        selectedFile
      );
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      await onUpdated();
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "The document could not be uploaded."
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex items-center justify-between gap-3">
        <div>
          <CardTitle className="capitalize">{verification.role_type} verification</CardTitle>
          <p className="mt-1 text-xs text-slate-500">
            Submitted {verification.submitted_at
              ? new Date(verification.submitted_at).toLocaleDateString()
              : "date unavailable"}
          </p>
        </div>
        <StatusBadge status={verification.status} />
      </CardHeader>
      <CardContent className="space-y-5">
        {verification.rejection_reason && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <p className="font-semibold">Changes requested</p>
            <p className="mt-1">{verification.rejection_reason}</p>
            <p className="mt-2 text-xs">
              Uploading a new document resubmits this application for review.
            </p>
          </div>
        )}

        <div>
          <h4 className="text-sm font-semibold text-slate-800">Verification documents</h4>
          {loadingDocuments ? (
            <p className="mt-2 text-sm text-slate-500">Loading documents...</p>
          ) : documents.length ? (
            <ul className="mt-2 divide-y divide-slate-100">
              {documents.map((document) => (
                <li
                  key={document.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                >
                  <a
                    href={getVerificationDocumentHref(
                      organization.id,
                      verification.role_type,
                      document.id
                    )}
                    className="font-medium text-teal-700 underline-offset-2 hover:underline"
                  >
                    {document.original_filename}
                  </a>
                  <span className="text-xs text-slate-500">
                    {formatBytes(document.file_size)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-slate-500">No documents submitted yet.</p>
          )}
        </div>

        {verification.status === "pending" || verification.status === "rejected" ? (
          <form onSubmit={handleUpload} className="space-y-3">
            <FormField
              label="Add verification document"
              htmlFor={`document-${verification.id}`}
              hint="PDF, JPEG or PNG; maximum 10 MB. Files are private and available only to authorized organization members and reviewers."
              required
            >
              <Input
                ref={fileInputRef}
                id={`document-${verification.id}`}
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
                disabled={uploading}
                className="h-auto py-2"
              />
            </FormField>
            <FormError message={error} />
            <Button type="submit" isLoading={uploading} disabled={!selectedFile}>
              {verification.status === "rejected" ? "Resubmit for review" : "Upload document"}
            </Button>
          </form>
        ) : (
          <p className="text-sm text-slate-600">
            Document submission is closed for this verification status.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
