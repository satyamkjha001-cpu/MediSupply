import { apiClient } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type { PaginationMeta, ResourceId, SortOrder } from "@/types/common";
import type {
  CreateProductPayload,
  Product,
  UpdateProductPayload,
} from "@/types/product";

export interface ProductCollectionResult {
  count: number;
  data: Product[];
}

export interface PaginatedProductsResult {
  data: Product[];
  pagination: PaginationMeta;
}

export interface ProductSearchOptions {
  limit?: number;
  offset?: number;
}

export interface ProductPaginationOptions {
  page?: number;
  limit?: number;
}

export type ProductSortField =
  | "id"
  | "name"
  | "generic_name"
  | "manufacturer"
  | "dosage_form"
  | "created_at";

export interface ProductFilters {
  manufacturer?: string;
  dosage_form?: Product["dosage_form"];
  strength?: string;
  pack_size?: string;
}

export interface AdvancedProductSearchOptions
  extends ProductPaginationOptions {
  searchTerm?: string;
  filters?: ProductFilters;
  sortBy?: ProductSortField;
  order?: SortOrder;
}

function buildQuery(
  endpoint: string,
  values: ReadonlyArray<readonly [string, string | number | undefined | null]>
): string {
  const params = new URLSearchParams();

  for (const [key, value] of values) {
    if (value === undefined || value === null) continue;

    const normalized = String(value).trim();
    if (normalized) params.set(key, normalized);
  }

  const query = params.toString();
  return query ? `${endpoint}?${query}` : endpoint;
}

function hasProductFilters(filters: ProductFilters = {}): boolean {
  return Object.values(filters).some(
    (value) => typeof value === "string" && value.trim().length > 0
  );
}

export function getProducts(): Promise<Product[]> {
  return apiClient.get<Product[]>(API_ENDPOINTS.products.base);
}

export function getProductById(id: ResourceId): Promise<Product> {
  return apiClient.get<Product>(API_ENDPOINTS.products.byId(id));
}

export function createProduct(
  payload: CreateProductPayload
): Promise<Product> {
  return apiClient.post<Product>(API_ENDPOINTS.products.base, payload);
}

export function updateProduct(
  id: ResourceId,
  payload: UpdateProductPayload
): Promise<Product> {
  return apiClient.patch<Product>(API_ENDPOINTS.products.byId(id), payload);
}

export function deleteProduct(id: ResourceId): Promise<Product> {
  return apiClient.delete<Product>(API_ENDPOINTS.products.byId(id));
}

export function searchProducts(
  searchTerm: string,
  options: ProductSearchOptions = {}
): Promise<ProductCollectionResult> {
  const normalizedTerm = searchTerm.trim();
  if (!normalizedTerm) {
    throw new Error("Enter a search term to search the product catalog.");
  }

  return apiClient.get<ProductCollectionResult>(
    buildQuery(API_ENDPOINTS.products.search, [
      ["searchTerm", normalizedTerm],
      ["limit", options.limit],
      ["offset", options.offset],
    ])
  );
}

export function filterProducts(
  filters: ProductFilters,
  options: ProductSearchOptions = {}
): Promise<ProductCollectionResult> {
  if (!hasProductFilters(filters)) {
    throw new Error("Choose at least one product filter.");
  }

  return apiClient.get<ProductCollectionResult>(
    buildQuery(API_ENDPOINTS.products.filter, [
      ["manufacturer", filters.manufacturer],
      ["dosage_form", filters.dosage_form],
      ["strength", filters.strength],
      ["pack_size", filters.pack_size],
      ["limit", options.limit],
      ["offset", options.offset],
    ])
  );
}

export function getProductsPaginated(
  options: ProductPaginationOptions = {}
): Promise<PaginatedProductsResult> {
  return apiClient.get<PaginatedProductsResult>(
    buildQuery(API_ENDPOINTS.products.pagination, [
      ["page", options.page],
      ["limit", options.limit],
    ])
  );
}

export function getProductsSorted(
  sortBy: ProductSortField,
  order: SortOrder
): Promise<ProductCollectionResult> {
  return apiClient.get<ProductCollectionResult>(
    buildQuery(API_ENDPOINTS.products.sort, [
      ["sortBy", sortBy],
      ["order", order],
    ])
  );
}

export function searchProductsAdvanced(
  options: AdvancedProductSearchOptions
): Promise<PaginatedProductsResult> {
  const { searchTerm, filters = {} } = options;
  const normalizedTerm = searchTerm?.trim();

  if (!normalizedTerm && !hasProductFilters(filters)) {
    throw new Error(
      "Enter a search term or choose at least one product filter."
    );
  }

  return apiClient.get<PaginatedProductsResult>(
    buildQuery(API_ENDPOINTS.products.advancedSearch, [
      ["searchTerm", normalizedTerm],
      ["manufacturer", filters.manufacturer],
      ["dosage_form", filters.dosage_form],
      ["strength", filters.strength],
      ["pack_size", filters.pack_size],
      ["sortBy", options.sortBy],
      ["order", options.order],
      ["page", options.page],
      ["limit", options.limit],
    ])
  );
}
