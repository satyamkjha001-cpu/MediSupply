"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <p className="text-xs font-semibold uppercase tracking-wider text-red-600">
        Unexpected Error
      </p>
      <h2 className="mt-2 text-2xl font-bold text-slate-900">
        Something went wrong
      </h2>
      <p className="mt-2 max-w-md text-sm text-slate-600">
        {error.message || "An unexpected error occurred while loading this view."}
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 rounded-lg bg-[#0f2942] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#163a5c]"
      >
        Try Again
      </button>
    </div>
  );
}
