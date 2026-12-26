"use client";

import { cn } from "@/lib/utils";
import { formatLabel } from "@/lib/format";
import { StatusBadge } from "./StatusBadge";

const TONE_MAP: Record<string, string> = {
  // Positive
  active: "border-emerald-200 bg-emerald-50 text-emerald-800",
  paid: "border-emerald-200 bg-emerald-50 text-emerald-800",
  delivered: "border-emerald-200 bg-emerald-50 text-emerald-800",
  completed: "border-emerald-200 bg-emerald-50 text-emerald-800",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-800",
  resolved: "border-emerald-200 bg-emerald-50 text-emerald-800",
  refunded: "border-emerald-200 bg-emerald-50 text-emerald-800",
  // Gold
  confirmed: "border-[#D9C49A] bg-[#F4EFE4] text-[#84662E]",
  valued: "border-[#D9C49A] bg-[#F4EFE4] text-[#84662E]",
  scheduled: "border-[#D9C49A] bg-[#F4EFE4] text-[#84662E]",
  // Amber
  pending: "border-amber-200 bg-amber-50 text-amber-800",
  processing: "border-amber-200 bg-amber-50 text-amber-800",
  requested: "border-amber-200 bg-amber-50 text-amber-800",
  in_progress: "border-amber-200 bg-amber-50 text-amber-800",
  initiated: "border-amber-200 bg-amber-50 text-amber-800",
  medium: "border-amber-200 bg-amber-50 text-amber-800",
  // Blue
  shipped: "border-sky-200 bg-sky-50 text-sky-800",
  picked_up: "border-sky-200 bg-sky-50 text-sky-800",
  open: "border-sky-200 bg-sky-50 text-sky-800",
  // Negative
  failed: "border-rose-200 bg-rose-50 text-rose-800",
  cancelled: "border-rose-200 bg-rose-50 text-rose-800",
  rejected: "border-rose-200 bg-rose-50 text-rose-800",
  expired: "border-rose-200 bg-rose-50 text-rose-800",
  high: "border-rose-200 bg-rose-50 text-rose-800",
  no_show: "border-rose-200 bg-rose-50 text-rose-800",
  // Neutral
  closed: "border-stone-200 bg-stone-100 text-stone-700",
  low: "border-stone-200 bg-stone-100 text-stone-700",
};

interface StatusSelectProps<T extends string> {
  value: T;
  options: readonly T[];
  onChange: (nextValue: T) => void;
  disabled?: boolean;
  label: string;
  lockedValues?: readonly string[];
  className?: string;
}

export function StatusSelect<T extends string>({
  value,
  options,
  onChange,
  disabled = false,
  label,
  lockedValues = ["completed", "closed"],
  className,
}: StatusSelectProps<T>) {
  const safeValue = typeof value === "string" ? value : "";
  const normalized = safeValue.toLowerCase().trim();

  if (lockedValues.includes(normalized)) {
    return <StatusBadge status={safeValue} className={className} />;
  }

  const tone = TONE_MAP[normalized] ?? "border-stone-200 bg-stone-100 text-stone-700";

  return (
    <select
      aria-label={label}
      value={value}
      disabled={disabled}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => onChange(e.target.value as T)}
      className={cn(
        "cursor-pointer rounded-full border px-3 py-1 text-[11px] font-medium transition focus:outline-none focus:ring-2 focus:ring-[#B89758]/25 disabled:cursor-not-allowed disabled:opacity-60",
        tone,
        className
      )}
    >
      {!options.includes(value) && safeValue && (
        <option value={value} className="bg-white text-[#141414]">
          {formatLabel(safeValue)}
        </option>
      )}
      {options.map((opt) => (
        <option key={opt} value={opt} className="bg-white text-[#141414]">
          {formatLabel(opt)}
        </option>
      ))}
    </select>
  );
}
