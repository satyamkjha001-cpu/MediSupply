"use client";

import { useState } from "react";
import { Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { LoadingState } from "@/components/common/loading-state";
import { PageHeader } from "@/components/common/page-header";
import { Pagination } from "@/components/ui/pagination";
import { ProductDeleteDialog } from "@/features/products/components/product-delete-dialog";
import { ProductFilters } from "@/features/products/components/product-filters";
import { ProductForm } from "@/features/products/components/product-form";
import { ProductSearch } from "@/features/products/components/product-search";
import { ProductTable } from "@/features/products/components/product-table";
import { useAuth } from "@/contexts/auth-context";
import { useProducts } from "@/features/products/hooks/use-products";
import type { ProductFilters as ProductFilterValues } from "@/features/products/services/product.service";
import type { CreateProductPayload, Product } from "@/types/product";

type ProductDialog = "create" | "edit" | "view" | null;

export function ProductCatalog() {
  const { user } = useAuth();
  // The API allows only administrators to change the shared catalog.
  const canManage = user?.platform_role === "admin";
  const {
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
  } = useProducts();
  const [dialog, setDialog] = useState<ProductDialog>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const activeFilters: ProductFilterValues = {
    manufacturer: query.filters.manufacturer ?? "",
    dosage_form: query.filters.dosage_form ?? undefined,
    strength: query.filters.strength ?? "",
  };
  const hasActiveCriteria =
    Boolean(query.searchTerm.trim()) ||
    Object.values(activeFilters).some(
      (value) => typeof value === "string" && value.trim().length > 0
    );

  function openProductDialog(type: Exclude<ProductDialog, null>, product?: Product) {
    setSelectedProduct(product ?? null);
    setDialog(type);
  }

  function closeProductDialog() {
    setDialog(null);
    setSelectedProduct(null);
  }

  async function handleSave(payload: CreateProductPayload) {
    if (dialog === "edit" && selectedProduct) {
      await update(selectedProduct.id, payload);
      setNotice(`${selectedProduct.name} was updated.`);
    } else {
      const created = await create(payload);
      setNotice(`${created.name} was added to the catalog.`);
    }
    closeProductDialog();
  }

  async function handleDelete(product: Product) {
    await remove(product.id);
    setNotice(`${product.name} was deleted.`);
  }

  function clearSearchAndFilters() {
    setSearchTerm("");
    setFilters({});
  }

  return (
    <>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Workspace"
          title="Product catalog"
          description="Browse the shared pharmaceutical product catalog."
          actions={
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => void refresh()}
                isLoading={isRefreshing}
                aria-label="Refresh product catalog"
              >
                <RefreshCw aria-hidden="true" className="h-4 w-4" />
                Refresh
              </Button>
              {canManage && (
                <Button
                  type="button"
                  onClick={() => openProductDialog("create")}
                >
                  <Plus aria-hidden="true" className="h-4 w-4" />
                  Add product
                </Button>
              )}
            </>
          }
        />

        {notice && (
          <div
            role="status"
            className="flex items-center justify-between gap-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="font-medium underline underline-offset-2"
            >
              Dismiss
            </button>
          </div>
        )}

        <Card className="overflow-hidden">
          <div className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Catalog records
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {pagination
                    ? `${pagination.totalRecords.toLocaleString()} ${
                        pagination.totalRecords === 1 ? "product" : "products"
                      }`
                    : "Loading product count"}
                </p>
              </div>
              {isRefreshing && (
                <span role="status" className="text-xs text-slate-500">
                  Updating results…
                </span>
              )}
            </div>
            <ProductSearch
              key={query.searchTerm}
              value={query.searchTerm}
              onSearch={setSearchTerm}
            />
            <ProductFilters
              key={`${activeFilters.manufacturer}|${activeFilters.dosage_form ?? ""}|${activeFilters.strength}`}
              value={activeFilters}
              onApply={setFilters}
            />
          </div>

          {error ? (
            <div className="border-t border-slate-100 p-4 sm:p-5">
              <ErrorState
                title="Product catalog unavailable"
                description={error}
                action={
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void refresh()}
                    isLoading={isRefreshing}
                  >
                    <RefreshCw aria-hidden="true" className="h-4 w-4" />
                    Retry
                  </Button>
                }
              />
            </div>
          ) : isLoading ? (
            <div className="border-t border-slate-100">
              <LoadingState label="Loading product catalog…" />
            </div>
          ) : products.length === 0 ? (
            <div className="border-t border-slate-100 p-4 sm:p-5">
              <EmptyState
                title={
                  hasActiveCriteria
                    ? "No products match these criteria"
                    : "No products in the catalog yet"
                }
                description={
                  hasActiveCriteria
                    ? "Try a different search term or clear some filters."
                    : canManage
                      ? "Add a product to make it available in the catalog."
                      : "Products appear here once an administrator adds them."
                }
                action={
                  hasActiveCriteria ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={clearSearchAndFilters}
                    >
                      Clear search and filters
                    </Button>
                  ) : canManage ? (
                    <Button
                      type="button"
                      onClick={() => openProductDialog("create")}
                    >
                      <Plus aria-hidden="true" className="h-4 w-4" />
                      Add product
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <>
              <div className="border-t border-slate-100">
                <ProductTable
                  products={products}
                  canManage={canManage}
                  onView={(product) => openProductDialog("view", product)}
                  onEdit={(product) => openProductDialog("edit", product)}
                  onDelete={setProductToDelete}
                />
              </div>
              {pagination && pagination.totalRecords > 0 && (
                <Pagination
                  page={pagination.page}
                  totalPages={pagination.totalPages}
                  totalRecords={pagination.totalRecords}
                  onPageChange={setPage}
                />
              )}
            </>
          )}
        </Card>
      </div>

      <Dialog
        open={dialog === "create" || dialog === "edit"}
        onClose={closeProductDialog}
        title={dialog === "edit" ? "Edit product" : "Add product"}
        description="Product details are validated here and again by the product API."
      >
        <ProductForm
          key={selectedProduct?.id ?? "new-product"}
          product={dialog === "edit" ? selectedProduct : null}
          isSubmitting={isMutating}
          onSubmit={handleSave}
          onCancel={closeProductDialog}
        />
      </Dialog>

      <Dialog
        open={dialog === "view" && Boolean(selectedProduct)}
        onClose={closeProductDialog}
        title={selectedProduct?.name ?? "Product details"}
        description={selectedProduct?.generic_name ?? "Catalog product"}
      >
        {selectedProduct && (
          <div className="space-y-4">
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {[
                ["Manufacturer", selectedProduct.manufacturer],
                ["Strength", selectedProduct.strength],
                ["Dosage form", selectedProduct.dosage_form],
                ["Pack size", selectedProduct.pack_size],
                ["Created", selectedProduct.created_at],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    {label}
                  </dt>
                  <dd className="mt-1 text-sm text-slate-900">
                    {value || "Not provided"}
                  </dd>
                </div>
              ))}
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Description
                </dt>
                <dd className="mt-1 whitespace-pre-wrap text-sm text-slate-900">
                  {selectedProduct.description || "No description provided"}
                </dd>
              </div>
            </dl>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <Button type="button" variant="outline" onClick={closeProductDialog}>
                Close
              </Button>
              {canManage && (
                <Button
                  type="button"
                  onClick={() => openProductDialog("edit", selectedProduct)}
                >
                  Edit product
                </Button>
              )}
            </div>
          </div>
        )}
      </Dialog>

      <ProductDeleteDialog
        product={productToDelete}
        onClose={() => setProductToDelete(null)}
        onDelete={handleDelete}
      />
    </>
  );
}
