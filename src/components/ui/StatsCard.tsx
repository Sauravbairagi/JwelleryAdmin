import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatsCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  helper?: string;
  accent?: "gold" | "charcoal" | "emerald" | "rose";
  onClick?: () => void;
  className?: string;
}

const ACCENT_STYLES: Record<NonNullable<StatsCardProps["accent"]>, string> = {
  gold: "bg-[#F4EFE4] text-[#9A7B3E] border-[#D9C49A]/60",
  charcoal: "bg-[#141414] text-[#D9C49A] border-[#141414]",
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  rose: "bg-rose-50 text-rose-700 border-rose-200/80",
};

export function StatsCard({
  label,
  value,
  icon: Icon,
  helper,
  accent = "gold",
  onClick,
  className,
}: StatsCardProps) {
  const Wrapper = onClick ? "button" : "div";

  return (
    <Wrapper
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "aurelia-card group flex w-full min-w-0 flex-col justify-between rounded-2xl p-4 text-left transition-all duration-200 sm:p-5",
        onClick && "cursor-pointer hover:border-[#B89758]/50 hover:shadow-[0_8px_24px_rgba(20,20,20,0.06)]",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6B655D]">
          {label}
        </span>
        <span
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:scale-105",
            ACCENT_STYLES[accent]
          )}
        >
          <Icon className="h-4 w-4" strokeWidth={1.75} />
        </span>
      </div>

      <div className="mt-3 sm:mt-4">
        <p className="font-editorial break-words text-2xl font-semibold leading-none tracking-tight text-[#141414] sm:text-3xl">
          {value}
        </p>
        {helper && <p className="mt-2 text-xs text-[#6B655D]">{helper}</p>}
      </div>
    </Wrapper>
  );
}
