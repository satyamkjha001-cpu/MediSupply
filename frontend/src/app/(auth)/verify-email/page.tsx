"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api/api-error";
import {
  AuthHeading,
  AuthSuccess,
  BackToSignIn,
} from "@/features/auth/components/auth-page";
import { EmailLinkForm } from "@/features/auth/components/email-link-form";
import {
  readLinkToken,
  requestVerificationEmail,
  verifyEmail,
} from "@/features/auth/services/account.service";
import { FormError } from "@/components/forms/form-error";
import { Button } from "@/components/ui/button";

export default function VerifyEmailPage() {
  const [error, setError] = useState<string | null>(null);
  const [needsNewLink, setNeedsNewLink] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // A click is required so that mail scanners opening the link do not use it up.
  const handleVerify = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      await verifyEmail(readLinkToken());
      setIsVerified(true);
    } catch (verifyError) {
      setError(
        verifyError instanceof ApiError
          ? verifyError.message
          : "Unable to verify the address. Please try again."
      );
      setNeedsNewLink(
        verifyError instanceof ApiError &&
          verifyError.errorCode === "INVALID_OR_EXPIRED_TOKEN"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isVerified) {
    return (
      <AuthSuccess
        title="Email verified"
        message="You can now sign in to your workspace."
      />
    );
  }

  return (
    <div>
      <AuthHeading eyebrow="Verify email" title="Confirm your email address">
        {needsNewLink
          ? "Enter your email address to get a new link."
          : "Confirm only if you created a MediSupply account."}
      </AuthHeading>
      <div className="space-y-4">
        <FormError message={error} />
        {needsNewLink ? (
          <EmailLinkForm
            submitLabel="Send a new link"
            onRequest={requestVerificationEmail}
          />
        ) : (
          <Button
            size="lg"
            className="w-full"
            isLoading={isSubmitting}
            onClick={handleVerify}
          >
            Verify email address
          </Button>
        )}
      </div>
      <BackToSignIn />
    </div>
  );
}
