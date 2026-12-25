"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, EyeOff } from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import { ApiError } from "@/lib/api/api-error";
import type { ApiSuccessResponse } from "@/types/api";
import type { RegisterPayload } from "@/types/auth";
import { EmailLinkForm } from "@/features/auth/components/email-link-form";
import { requestVerificationEmail } from "@/features/auth/services/account.service";
import { FormField } from "@/components/forms/form-field";
import { FormError } from "@/components/forms/form-error";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface RegistrationFields {
  first_name?: string;
  last_name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  phone?: string;
}

export default function RegisterPage() {
  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    password: "",
    confirmPassword: "",
    phone: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<RegistrationFields>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const updateField = (field: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError(null);

    const nextErrors: RegistrationFields = {};
    const email = form.email.trim().toLowerCase();

    if (!form.first_name.trim()) {
      nextErrors.first_name = "First name is required.";
    } else if (form.first_name.trim().length > 100) {
      nextErrors.first_name = "First name must be 100 characters or fewer.";
    }

    if (!form.last_name.trim()) {
      nextErrors.last_name = "Last name is required.";
    } else if (form.last_name.trim().length > 100) {
      nextErrors.last_name = "Last name must be 100 characters or fewer.";
    }

    if (!email) {
      nextErrors.email = "Email is required.";
    } else if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (!form.password) {
      nextErrors.password = "Password is required.";
    } else if (form.password.length < 12 || form.password.length > 128) {
      nextErrors.password =
        "Password must contain between 12 and 128 characters.";
    }

    if (form.confirmPassword !== form.password) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    if (form.phone) {
      if (!/^\+?[1-9]\d{7,14}$/.test(form.phone.trim())) {
        nextErrors.phone =
          "Phone must be a valid international number.";
      }
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const payload: RegisterPayload = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      email,
      password: form.password,
    };

    if (form.phone.trim()) {
      payload.phone = form.phone.trim();
    }

    setIsSubmitting(true);
    try {
      await apiClient.post<ApiSuccessResponse<unknown>>(
        API_ENDPOINTS.auth.register,
        payload
      );

      setRegisteredEmail(email);
      setForm({
        first_name: "",
        last_name: "",
        email: "",
        password: "",
        confirmPassword: "",
        phone: "",
      });
    } catch (submissionError) {
      if (submissionError instanceof ApiError) {
        if (
          submissionError.errorCode === "EMAIL_ALREADY_EXISTS" &&
          !fieldErrors.email
        ) {
          setFieldErrors((current) => ({
            ...current,
            email: "An account with this email already exists.",
          }));
        } else if (
          submissionError.errorCode === "PHONE_ALREADY_EXISTS" &&
          !fieldErrors.phone
        ) {
          setFieldErrors((current) => ({
            ...current,
            phone: "This phone number is already registered.",
          }));
        } else {
          setServerError(submissionError.message);
        }
      } else {
        setServerError("Unable to reach MediSupply. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      {registeredEmail ? (
        <div className="text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-teal-600" />
          <h1 className="mt-4 text-2xl font-bold text-slate-950">
            Check your email
          </h1>
          <p className="mb-6 mt-2 text-sm text-slate-600">
            We sent a link to <strong>{registeredEmail}</strong>. Open it to
            verify your address, then sign in.
          </p>
          <EmailLinkForm
            submitLabel="Resend verification email"
            onRequest={requestVerificationEmail}
            knownEmail={registeredEmail}
          />
          <Link
            href="/login"
            className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#0f2942] px-6 text-base font-medium text-white transition-colors hover:bg-[#163a5c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f2942] focus-visible:ring-offset-2"
          >
            Continue to login
          </Link>
        </div>
      ) : (
        <>
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">
              Create account
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">
              Register for MediSupply
            </h1>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            <FormError message={serverError} />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="First name"
                htmlFor="first_name"
                required
                error={fieldErrors.first_name}
              >
                <Input
                  id="first_name"
                  value={form.first_name}
                  hasError={Boolean(fieldErrors.first_name)}
                  onChange={(event) =>
                    updateField("first_name", event.target.value)
                  }
                  autoComplete="given-name"
                />
              </FormField>

              <FormField
                label="Last name"
                htmlFor="last_name"
                required
                error={fieldErrors.last_name}
              >
                <Input
                  id="last_name"
                  value={form.last_name}
                  hasError={Boolean(fieldErrors.last_name)}
                  onChange={(event) =>
                    updateField("last_name", event.target.value)
                  }
                  autoComplete="family-name"
                />
              </FormField>
            </div>

            <FormField
              label="Email"
              htmlFor="register-email"
              required
              error={fieldErrors.email}
            >
              <Input
                id="register-email"
                type="email"
                value={form.email}
                hasError={Boolean(fieldErrors.email)}
                onChange={(event) => updateField("email", event.target.value)}
                autoComplete="email"
              />
            </FormField>

            <FormField
              label="Phone"
              htmlFor="phone"
              error={fieldErrors.phone}
              hint="Optional international format, for example +15551234567"
            >
              <Input
                id="phone"
                type="tel"
                value={form.phone}
                hasError={Boolean(fieldErrors.phone)}
                onChange={(event) => updateField("phone", event.target.value)}
                autoComplete="tel"
              />
            </FormField>

            <FormField
              label="Password"
              htmlFor="register-password"
              required
              error={fieldErrors.password}
              hint="12 to 128 characters"
            >
              <div className="relative">
                <Input
                  id="register-password"
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  hasError={Boolean(fieldErrors.password)}
                  onChange={(event) =>
                    updateField("password", event.target.value)
                  }
                  autoComplete="new-password"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff aria-hidden="true" className="h-4 w-4" />
                  ) : (
                    <Eye aria-hidden="true" className="h-4 w-4" />
                  )}
                </button>
              </div>
            </FormField>

            <FormField
              label="Confirm password"
              htmlFor="confirm-password"
              required
              error={fieldErrors.confirmPassword}
            >
              <Input
                id="confirm-password"
                type={showPassword ? "text" : "password"}
                value={form.confirmPassword}
                hasError={Boolean(fieldErrors.confirmPassword)}
                onChange={(event) =>
                  updateField("confirmPassword", event.target.value)
                }
                autoComplete="new-password"
              />
            </FormField>

            <Button
              type="submit"
              size="lg"
              isLoading={isSubmitting}
              disabled={isSubmitting}
              className="w-full"
            >
              Create account
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-teal-700 hover:text-teal-800"
            >
              Sign in
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
