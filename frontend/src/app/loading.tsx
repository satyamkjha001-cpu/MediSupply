export default function Loading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-6">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-[#0f2942]" />
        <p className="text-sm font-medium text-slate-600">Loading MediSupply...</p>
      </div>
    </div>
  );
}
