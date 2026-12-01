/**
 * Centralized backend endpoint paths (relative to NEXT_PUBLIC_API_URL).
 * Only includes verified, live backend routes.
 */
export const API_ENDPOINTS = {
  health: "/health",
  organizations: {
    base: "/organizations",
    byId: (id: number | string) => `/organizations/${id}`,
    search: "/organizations/search",
    filter: "/organizations/filter",
    pagination: "/organizations/pagination",
    sort: "/organizations/sort",
    advancedSearch: "/organizations/advanced-search",
  },
  products: {
    base: "/products",
    byId: (id: number | string) => `/products/${id}`,
    search: "/products/search",
    filter: "/products/filter",
    pagination: "/products/pagination",
    sort: "/products/sort",
    advancedSearch: "/products/advanced-search",
  },
  suppliers: {
    base: "/suppliers",
    byId: (id: number | string) => `/suppliers/${id}`,
    search: "/suppliers/search",
    filter: "/suppliers/filter",
    pagination: "/suppliers/pagination",
    sort: "/suppliers/sort",
    advancedSearch: "/suppliers/advanced-search",
    count: "/suppliers/count",
    products: (supplierId: number | string) => `/suppliers/${supplierId}/products`,
    productById: (supplierId: number | string, productId: number | string) =>
      `/suppliers/${supplierId}/products/${productId}`,
  },
} as const;
