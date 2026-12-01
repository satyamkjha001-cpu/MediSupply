"use client";

import { Upload } from "lucide-react";

export interface FileUploadProps {
  id?: string;
  accept?: string;
  label?: string;
  onFileSelect: (file: File | null) => void;
}

export function FileUpload({
  id = "file-upload",
  accept,
  label = "Upload document (PDF, PNG, JPG)",
  onFileSelect,
}: FileUploadProps) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-8 text-center transition-colors hover:border-teal-600 hover:bg-teal-50/30"
    >
      <Upload className="h-6 w-6 text-slate-500" />
      <span className="mt-2 text-sm font-medium text-slate-700">{label}</span>
      <span className="mt-1 text-xs text-slate-500">Click to browse files</span>
      <input
        id={id}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(e) => onFileSelect(e.target.files?.[0] ?? null)}
      />
    </label>
  );
}
