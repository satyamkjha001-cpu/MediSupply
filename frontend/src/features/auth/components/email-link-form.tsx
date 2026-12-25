"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api/api-error";
import { FormError } from "@/components/forms/form-error";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface EmailLinkFormProps {
  submitLabel: string;
  onRequest: (email: string) => Promise<{ message: string }>;
  /** Hides the email field when the address is already known. */
  knownEmail?: string;
}

/** Asks the API to email a link and shows its answer. */
export function EmailLinkForm({
  submitLabel,
  onRequest,
  knownEmail,
}: EmailLinkFormProps) {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string>();
  const [serverError, setServerError] = useState<string | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError(null);
    setSentMessage(null);

    const address = (knownEmail ?? email).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setFieldError("Enter a valid email address.");
      return;
    }
    setFieldError(undefined);

    setIsSubmitting(true);
    try {
      setSentMessage((await onRequest(address)).message);
    } catch (error) {
      setServerError(
        error instanceof ApiError
          ? error.message
          : "Unable to request a link. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="space-y-4" onSubmit={handleSubmit} noValidate>
      <FormError message={serverError} />

      {knownEmail === undefined && (
        <FormField label="Email" htmlFor="link-email" required error={fieldError}>
          <Input
            id="link-email"
            type="email"
            autoComplete="email"
            value={email}
            hasError={Boolean(fieldError)}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@company.com"
          />
        </FormField>
      )}

      <Button
        type="submit"
        size="lg"
        variant={knownEmail === undefined ? "primary" : "outline"}
        isLoading={isSubmitting}
        className="w-full"
      >
        {submitLabel}
      </Button>

      {sentMessage && (
        <p role="status" className="text-sm text-slate-600">
          {sentMessage} If nothing arrives, wait a minute before asking again.
        </p>
      )}
    </form>
  );
}
