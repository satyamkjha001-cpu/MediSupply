"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { Product } from "@/types/product";

export interface ProductDeleteDialogProps {
  product: Product | null;
  onClose: () => void;
  onDelete: (product: Product) => Promise<void>;
}

export function ProductDeleteDialog({
  product,
  onClose,
  onDelete,
}: ProductDeleteDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    if (!product) return;
    setError(null);
    setIsDeleting(true);

    try {
      await onDelete(product);
      onClose();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "The product could not be deleted. Please try again."
      );
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <Dialog
      open={Boolean(product)}
      onClose={onClose}
      title="Delete product?"
      description={
        product
          ? `${product.name} will be removed from the product catalog.`
          : undefined
      }
      role="alertdialog"
    >
      <div className="space-y-5">
        <div className="flex gap-3 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle
            aria-hidden="true"
            className="mt-0.5 h-5 w-5 shrink-0"
          />
          <p>
            Products referenced by an RFQ cannot be deleted. Any restrictions
            will be reported by the server.
          </p>
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isDeleting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={() => void handleDelete()}
            isLoading={isDeleting}
          >
            Delete product
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
