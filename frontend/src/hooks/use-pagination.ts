"use client";

import { useCallback, useState } from "react";
import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from "@/lib/constants";

export function usePagination(
  initialPage = DEFAULT_PAGE,
  initialLimit = DEFAULT_PAGE_SIZE
) {
  const [page, setPage] = useState(initialPage);
  const [limit, setLimit] = useState(initialLimit);

  const resetPage = useCallback(() => setPage(DEFAULT_PAGE), []);

  const updateLimit = useCallback((nextLimit: number) => {
    setLimit(nextLimit);
    setPage(DEFAULT_PAGE);
  }, []);

  return {
    page,
    limit,
    setPage,
    setLimit: updateLimit,
    resetPage,
  };
}
