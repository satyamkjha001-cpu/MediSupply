"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/auth-context";
import { ApiError } from "@/lib/api/api-error";
import {
  AuthHeading,
  AuthSuccess,
  BackToSignIn,
} from "@/features/auth/components/auth-page";
import {
  readLinkToken,
  resetPassword,
} from "@/features/auth/services/account.service";
import { FormError } from "@/components/forms/form-error";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function ResetPasswordPage() {
  const { refreshSession } = useAuth();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    password?: string;
    confirmation?: string;
  }>({});
  const [error, setError] = useState<string | null>(null);
  const [needsNewLink, setNeedsNewLink] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const nextErrors: typeof fieldErrors = {};
    if (password.length < 12 || password.length > 128) {
      nextErrors.password =
        "Password must contain between 12 and 128 characters.";
    }
    if (confirmation !== password) {
      nextErrors.confirmation = "Passwords do not match.";
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      await resetPassword(readLinkToken(), password);
      setIsDone(true);
      // The reset ended any session in this browser; forget it here as well.
      void refreshSession();
    } catch (resetError) {
      setError(
        resetError instanceof ApiError
          ? resetError.message
          : "Unable to change the password. Please try again."
      );
      setNeedsNewLink(
        resetError instanceof ApiError &&
          resetError.errorCode === "INVALID_OR_EXPIRED_TOKEN"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isDone) {
    return (
      <AuthSuccess
        title="Password changed"
        message="Sign in with your new password. Other sessions were signed out."
      />
    );
  }

  return (
    <div>
      <AuthHeading eyebrow="Reset password" title="Choose a new password" />
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <FormError message={error} />
        {needsNewLink && (
          <Link
            href="/forgot-password"
            className="block text-sm font-semibold text-teal-700 hover:text-teal-800"
          >
            Request a new link
          </Link>
        )}

        <FormField
          label="New password"
          htmlFor="new-password"
          required
          error={fieldErrors.password}
          hint="12 to 128 characters"
        >
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            value={password}
            hasError={Boolean(fieldErrors.password)}
            onChange={(event) => setPassword(event.target.value)}
          />
        </FormField>

        <FormField
          label="Confirm new password"
          htmlFor="confirm-new-password"
          required
          error={fieldErrors.confirmation}
        >
          <Input
            id="confirm-new-password"
            type="password"
            autoComplete="new-password"
            value={confirmation}
            hasError={Boolean(fieldErrors.confirmation)}
            onChange={(event) => setConfirmation(event.target.value)}
          />
        </FormField>

        <Button type="submit" size="lg" isLoading={isSubmitting} className="w-full">
          Change password
        </Button>
      </form>
      <BackToSignIn />
    </div>
  );
}
