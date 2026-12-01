"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center text-slate-900">
        <h2 className="text-2xl font-bold">Application Error</h2>
        <p className="mt-2 max-w-md text-sm text-slate-600">
          {error.message || "A critical error occurred."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 rounded-lg bg-[#0f2942] px-4 py-2 text-sm font-medium text-white hover:bg-[#163a5c]"
        >
          Reload
        </button>
      </body>
    </html>
  );
}
