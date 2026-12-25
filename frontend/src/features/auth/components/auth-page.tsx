import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

const primaryLinkClass =
  "mt-6 inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#0f2942] px-6 text-base font-medium text-white transition-colors hover:bg-[#163a5c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f2942] focus-visible:ring-offset-2";

export function AuthHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">
        {eyebrow}
      </p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">
        {title}
      </h1>
      {children && <p className="mt-2 text-sm text-slate-600">{children}</p>}
    </div>
  );
}

export function AuthSuccess({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <div className="text-center" role="status">
      <CheckCircle2 className="mx-auto h-12 w-12 text-teal-600" />
      <h1 className="mt-4 text-2xl font-bold text-slate-950">{title}</h1>
      <p className="mt-2 text-sm text-slate-600">{message}</p>
      <Link href="/login" className={primaryLinkClass}>
        Continue to sign in
      </Link>
    </div>
  );
}

export function BackToSignIn() {
  return (
    <p className="mt-6 text-center text-sm">
      <Link
        href="/login"
        className="font-semibold text-teal-700 hover:text-teal-800"
      >
        Back to sign in
      </Link>
    </p>
  );
}
