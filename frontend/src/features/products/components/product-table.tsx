"use client";

import { Eye, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Product } from "@/types/product";

export interface ProductTableProps {
  products: Product[];
  canManage: boolean;
  onView: (product: Product) => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
}

function formatCreatedDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function ProductTable({
  products,
  canManage,
  onView,
  onEdit,
  onDelete,
}: ProductTableProps) {
  return (
    <Table className="min-w-[1050px]">
      <TableHeader>
        <TableRow className="hover:bg-slate-50">
          <TableHead scope="col">Product</TableHead>
          <TableHead scope="col">Manufacturer</TableHead>
          <TableHead scope="col">Strength</TableHead>
          <TableHead scope="col">Dosage form</TableHead>
          <TableHead scope="col">Pack size</TableHead>
          <TableHead scope="col">Added</TableHead>
          <TableHead scope="col" className="text-right">
            Actions
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {products.map((product) => (
          <TableRow key={product.id}>
            <TableCell className="min-w-56">
              <p className="font-semibold text-slate-900">{product.name}</p>
              <p className="mt-1 text-xs text-slate-500">
                {product.generic_name || "Generic name not provided"}
              </p>
            </TableCell>
            <TableCell>{product.manufacturer || "—"}</TableCell>
            <TableCell>{product.strength || "—"}</TableCell>
            <TableCell>
              {product.dosage_form ? (
                <Badge variant="teal" className="capitalize">
                  {product.dosage_form}
                </Badge>
              ) : (
                "—"
              )}
            </TableCell>
            <TableCell>{product.pack_size || "—"}</TableCell>
            <TableCell className="whitespace-nowrap text-slate-500">
              {formatCreatedDate(product.created_at)}
            </TableCell>
            <TableCell>
              <div className="flex justify-end gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onView(product)}
                  aria-label={`View ${product.name}`}
                  title="View product"
                >
                  <Eye aria-hidden="true" className="h-4 w-4" />
                </Button>
                {canManage && (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onEdit(product)}
                      aria-label={`Edit ${product.name}`}
                      title="Edit product"
                    >
                      <Pencil aria-hidden="true" className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onDelete(product)}
                      aria-label={`Delete ${product.name}`}
                      title="Delete product"
                      className="text-red-700 hover:bg-red-50 hover:text-red-800"
                    >
                      <Trash2 aria-hidden="true" className="h-4 w-4" />
                    </Button>
                  </>
                )}
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
