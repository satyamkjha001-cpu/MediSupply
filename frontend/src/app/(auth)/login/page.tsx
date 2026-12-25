"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { ApiError } from "@/lib/api/api-error";
import { EmailLinkForm } from "@/features/auth/components/email-link-form";
import { requestVerificationEmail } from "@/features/auth/services/account.service";
import { FormField } from "@/components/forms/form-field";
import { FormError } from "@/components/forms/form-error";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="h-96" aria-label="Loading login page" />}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, status } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);

  const redirectTo = searchParams.get("redirect");
  // Only known in-app areas are accepted, never an external address.
  const safeRedirect =
    redirectTo && /^\/(dashboard|admin)(\/|\?|$)/.test(redirectTo)
      ? redirectTo
      : "/dashboard";

  useEffect(() => {
    if (status === "authenticated") {
      router.replace(safeRedirect);
    }
  }, [router, safeRedirect, status]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError(null);
    setUnverifiedEmail(null);

    const nextFieldErrors: { email?: string; password?: string } = {};
    const normalizedEmail = email.trim();

    if (!normalizedEmail) {
      nextFieldErrors.email = "Email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      nextFieldErrors.email = "Enter a valid email address.";
    }

    if (!password) {
      nextFieldErrors.password = "Password is required.";
    } else if (password.length < 12 || password.length > 128) {
      nextFieldErrors.password =
        "Password must contain between 12 and 128 characters.";
    }

    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      await login({ email: normalizedEmail, password });
      router.replace(safeRedirect);
    } catch (submissionError) {
      if (submissionError instanceof ApiError) {
        if (submissionError.errorCode === "EMAIL_NOT_VERIFIED") {
          setUnverifiedEmail(normalizedEmail);
        }
        setServerError(
          submissionError.statusCode === 401
            ? "The email or password is incorrect, or the account is unavailable."
            : submissionError.statusCode === 0
              ? "Unable to reach MediSupply. Check your connection and try again."
              : submissionError.message
        );
      } else {
        setServerError("Unable to sign in. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">
          Secure sign in
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">
          Welcome back
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Sign in to your MediSupply workspace.
        </p>
      </div>

      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
        <FormError message={serverError} />

        <FormField
          label="Email"
          htmlFor="email"
          required
          error={fieldErrors.email}
        >
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            hasError={Boolean(fieldErrors.email)}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@company.com"
          />
        </FormField>

        <FormField
          label="Password"
          htmlFor="password"
          required
          error={fieldErrors.password}
        >
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              hasError={Boolean(fieldErrors.password)}
              onChange={(event) => setPassword(event.target.value)}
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

        <Button
          type="submit"
          size="lg"
          isLoading={isSubmitting}
          disabled={isSubmitting}
          className="w-full"
        >
          Sign in
        </Button>
      </form>

      {unverifiedEmail && (
        <div className="mt-4">
          <EmailLinkForm
            submitLabel="Resend verification email"
            onRequest={requestVerificationEmail}
            knownEmail={unverifiedEmail}
          />
        </div>
      )}

      <p className="mt-6 text-center text-sm">
        <Link
          href="/forgot-password"
          className="font-semibold text-teal-700 hover:text-teal-800"
        >
          Forgot your password?
        </Link>
      </p>

      <p className="mt-2 text-center text-sm text-slate-600">
        New to MediSupply?{" "}
        <Link
          href="/register"
          className="font-semibold text-teal-700 hover:text-teal-800"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
