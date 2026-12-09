"use client";

import { useState } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface ProductSearchProps {
  value: string;
  onSearch: (searchTerm: string) => void;
}

export function ProductSearch({ value, onSearch }: ProductSearchProps) {
  const [draft, setDraft] = useState(value);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch(draft.trim());
  }

  function handleClear() {
    setDraft("");
    onSearch("");
  }

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      className="flex w-full flex-col gap-2 sm:flex-row"
    >
      <label htmlFor="product-search" className="sr-only">
        Search products
      </label>
      <div className="relative min-w-0 flex-1">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
        />
        <Input
          id="product-search"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Search product, generic name or manufacturer"
          className="pl-9 pr-10"
        />
        {draft && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear product search"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        )}
      </div>
      <Button type="submit" className="shrink-0">
        <Search aria-hidden="true" className="h-4 w-4" />
        Search
      </Button>
    </form>
  );
}
