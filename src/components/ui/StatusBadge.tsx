import { cn } from "@/lib/utils";
import { formatLabel } from "@/lib/format";

type BadgeTone = "emerald" | "gold" | "amber" | "rose" | "slate" | "blue" | "charcoal";

const TONE_CLASSES: Record<BadgeTone, string> = {
  emerald: "bg-emerald-50 text-emerald-800 border-emerald-200/80",
  gold: "bg-[#F4EFE4] text-[#84662E] border-[#D9C49A]/80",
  amber: "bg-amber-50 text-amber-800 border-amber-200/80",
  rose: "bg-rose-50 text-rose-800 border-rose-200/80",
  slate: "bg-stone-100 text-stone-700 border-stone-200",
  blue: "bg-sky-50 text-sky-800 border-sky-200/80",
  charcoal: "bg-[#141414] text-[#FAF8F5] border-[#141414]",
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  emerald: "bg-emerald-500",
  gold: "bg-[#B89758]",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  slate: "bg-stone-400",
  blue: "bg-sky-500",
  charcoal: "bg-[#D9C49A]",
};

const STATUS_TONE_MAP: Record<string, BadgeTone> = {
  // Positive
  active: "emerald",
  paid: "emerald",
  delivered: "emerald",
  completed: "emerald",
  approved: "emerald",
  resolved: "emerald",
  refunded: "emerald",
  healthy: "emerald",
  ok: "emerald",
  // Gold / Brand
  confirmed: "gold",
  featured: "gold",
  valued: "gold",
  scheduled: "gold",
  admin: "gold",
  // Amber / Pending
  pending: "amber",
  processing: "amber",
  requested: "amber",
  in_progress: "amber",
  initiated: "amber",
  medium: "amber",
  partially_refunded: "amber",
  // Blue
  shipped: "blue",
  picked_up: "blue",
  open: "blue",
  virtual: "blue",
  // Negative
  failed: "rose",
  cancelled: "rose",
  rejected: "rose",
  expired: "rose",
  high: "rose",
  inactive: "rose",
  no_show: "rose",
  out_of_stock: "rose",
  // Neutral
  draft: "slate",
  archived: "slate",
  closed: "slate",
  low: "slate",
  customer: "slate",
  boutique: "charcoal",
};

interface StatusBadgeProps {
  status?: string | null;
  label?: string;
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
}

export function StatusBadge({
  status,
  label,
  tone,
  dot = true,
  className,
}: StatusBadgeProps) {
  const safeStatus = typeof status === "string" && status.trim() ? status : "";
  const key = safeStatus.toLowerCase().trim();
  const resolvedTone = tone ?? STATUS_TONE_MAP[key] ?? "slate";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide",
        TONE_CLASSES[resolvedTone],
        className
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", DOT_CLASSES[resolvedTone])} />}
      {label ?? (safeStatus ? formatLabel(safeStatus) : "Unknown")}
    </span>
  );
}
