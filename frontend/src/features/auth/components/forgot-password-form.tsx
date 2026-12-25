"use client";

import { EmailLinkForm } from "@/features/auth/components/email-link-form";
import { requestPasswordReset } from "@/features/auth/services/account.service";

export function ForgotPasswordForm() {
  return (
    <EmailLinkForm
      submitLabel="Send reset link"
      onRequest={requestPasswordReset}
    />
  );
}
