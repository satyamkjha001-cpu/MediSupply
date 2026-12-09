"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/common/error-state";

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
    <div className="mx-auto flex min-h-[60vh] w-full max-w-2xl items-center px-6 py-10">
      <ErrorState
        title="Something went wrong"
        description={
          error.message || "An unexpected error occurred while loading this view."
        }
        action={<Button onClick={reset}>Try again</Button>}
      />
    </div>
  );
}
