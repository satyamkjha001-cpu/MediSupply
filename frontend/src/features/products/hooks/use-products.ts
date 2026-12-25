"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PaginationMeta, ResourceId } from "@/types/common";
import type {
  CreateProductPayload,
  Product,
  UpdateProductPayload,
} from "@/types/product";
import {
  createProduct as createProductRequest,
  deleteProduct as deleteProductRequest,
  getProductsPaginated,
  searchProductsAdvanced,
  updateProduct as updateProductRequest,
} from "@/features/products/services/product.service";
import type { ProductFilters } from "@/features/products/services/product.service";

const DEFAULT_PAGE_SIZE = 10;

export interface ProductListQuery {
  searchTerm: string;
  filters: ProductFilters;
  page: number;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Unable to load the product catalog. Please try again.";
}

// Catalog state: the current search, its results and create, update and delete.
// Each change reloads the list, so the table always shows what the server has.
export function useProducts() {
  const [query, setQuery] = useState<ProductListQuery>({
    searchTerm: "",
    filters: {},
    page: 1,
  });
  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Only the newest request may update the page; older responses are ignored.
  const requestId = useRef(0);
  const hasLoaded = useRef(false);

  const loadProducts = useCallback(async () => {
    const currentRequestId = ++requestId.current;

    try {
      const hasSearch = query.searchTerm.trim().length > 0;
      const hasFilters = Object.values(query.filters).some(
        (value) => typeof value === "string" && value.trim().length > 0
      );
      const result =
        hasSearch || hasFilters
          ? await searchProductsAdvanced({
              searchTerm: query.searchTerm,
              filters: query.filters,
              page: query.page,
              limit: DEFAULT_PAGE_SIZE,
              sortBy: "name",
              order: "ASC",
            })
          : await getProductsPaginated({
              page: query.page,
              limit: DEFAULT_PAGE_SIZE,
            });

      if (requestId.current === currentRequestId) {
        setProducts(result.data);
        setPagination(result.pagination);
        setError(null);
      }
    } catch (loadError) {
      if (requestId.current === currentRequestId) {
        setError(getErrorMessage(loadError));
      }
    } finally {
      if (requestId.current === currentRequestId) {
        hasLoaded.current = true;
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [query]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadProducts();
    });

    return () => {
      active = false;
      requestId.current += 1;
    };
  }, [loadProducts]);

  const refresh = useCallback(() => {
    setIsRefreshing(hasLoaded.current);
    return loadProducts();
  }, [loadProducts]);

  const setSearchTerm = useCallback((searchTerm: string) => {
    setIsRefreshing(hasLoaded.current);
    setQuery((current) => ({ ...current, searchTerm, page: 1 }));
  }, []);

  const setFilters = useCallback((filters: ProductFilters) => {
    setIsRefreshing(hasLoaded.current);
    setQuery((current) => ({ ...current, filters, page: 1 }));
  }, []);

  const setPage = useCallback((page: number) => {
    setIsRefreshing(hasLoaded.current);
    setQuery((current) => ({ ...current, page }));
  }, []);

  const create = useCallback(
    async (payload: CreateProductPayload): Promise<Product> => {
      setIsMutating(true);
      setIsRefreshing(hasLoaded.current);
      try {
        const product = await createProductRequest(payload);
        await loadProducts();
        return product;
      } finally {
        setIsMutating(false);
        setIsRefreshing(false);
      }
    },
    [loadProducts]
  );

  const update = useCallback(
    async (
      id: ResourceId,
      payload: UpdateProductPayload
    ): Promise<Product> => {
      setIsMutating(true);
      setIsRefreshing(hasLoaded.current);
      try {
        const product = await updateProductRequest(id, payload);
        await loadProducts();
        return product;
      } finally {
        setIsMutating(false);
        setIsRefreshing(false);
      }
    },
    [loadProducts]
  );

  const remove = useCallback(
    async (id: ResourceId): Promise<Product> => {
      setIsMutating(true);
      setIsRefreshing(hasLoaded.current);
      try {
        const product = await deleteProductRequest(id);
        await loadProducts();
        return product;
      } finally {
        setIsMutating(false);
        setIsRefreshing(false);
      }
    },
    [loadProducts]
  );

  return {
    query,
    products,
    pagination,
    isLoading,
    isRefreshing,
    isMutating,
    error,
    refresh,
    setSearchTerm,
    setFilters,
    setPage,
    create,
    update,
    remove,
  };
}
