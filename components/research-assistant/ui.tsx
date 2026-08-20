import { Loader2 } from "lucide-react";

// A small spinner row used while chats/documents are loading.
export function LoadingRow({ label }: { label: string }) {
  return (
    <div className="flex h-24 items-center justify-center text-sm text-slate-500">
      <Loader2 size={18} className="mr-2 animate-spin" />
      {label}
    </div>
  );
}

// One of the little stat cards in the header (Docs, Chunks, Context).
export function Metric({
  icon,
  label,
  value
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm">
      <div className="flex items-center gap-2 text-slate-500">
        {icon}
        <span className="text-xs font-medium uppercase tracking-[0.12em]">{label}</span>
      </div>
      <p className="mt-1 text-xl font-semibold text-slate-950">{value}</p>
    </div>
  );
}
