"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  FileCheck,
  Gem,
  Gift,
  Headphones,
  Heart,
  HelpCircle,
  IndianRupee,
  Lock,
  Mail,
  MapPin,
  PackageCheck,
  Percent,
  Phone,
  RefreshCw,
  Repeat,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Truck,
  Undo2,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { inputClass } from "./FormField";

export interface TrustIconOption {
  name: string;
  label: string;
  keywords: string;
  icon: LucideIcon;
}

export const TRUST_ICON_OPTIONS: TrustIconOption[] = [
  { name: "shield-check", label: "Shield Check", keywords: "bis hallmark certified security safe warranty", icon: ShieldCheck },
  { name: "badge-check", label: "Verified Badge", keywords: "authentic certificate igi hallmark verified trust", icon: BadgeCheck },
  { name: "gem", label: "Gem", keywords: "gems diamond jewel solitaire stone purity", icon: Gem },
  { name: "refresh-cw", label: "Refresh Exchange", keywords: "exchange lifetime swap upgrade renew", icon: RefreshCw },
  { name: "rotate-ccw", label: "Return", keywords: "returns refund back policy 15 day", icon: RotateCcw },
  { name: "repeat", label: "Buyback", keywords: "repeat swap trade buyback exchange", icon: Repeat },
  { name: "undo-2", label: "Easy Return", keywords: "undo refund return policy", icon: Undo2 },
  { name: "truck", label: "Insured Delivery", keywords: "shipping free delivery courier transit", icon: Truck },
  { name: "package-check", label: "Secure Packaging", keywords: "box vault parcel tamper delivery", icon: PackageCheck },
  { name: "award", label: "Award", keywords: "heritage craftsmanship quality certified", icon: Award },
  { name: "crown", label: "Crown", keywords: "royal luxury bridal heritage premium", icon: Crown },
  { name: "sparkles", label: "Sparkles", keywords: "shine polish new gold diamond brilliance", icon: Sparkles },
  { name: "lock", label: "Secure Payment", keywords: "lock encrypted safe checkout razorpay", icon: Lock },
  { name: "indian-rupee", label: "Pricing / GST", keywords: "price rupee gst transparent money cost", icon: IndianRupee },
  { name: "percent", label: "Tax / Offer", keywords: "discount gst 3% percent offer making", icon: Percent },
  { name: "scale", label: "Weight / Purity", keywords: "grams weight balance purity karat", icon: Scale },
  { name: "file-check", label: "Certificate", keywords: "invoice document igi gia bis report", icon: FileCheck },
  { name: "wallet", label: "Wallet / EMI", keywords: "payment emi refund wallet money", icon: Wallet },
  { name: "credit-card", label: "Card Payment", keywords: "visa mastercard checkout payment", icon: CreditCard },
  { name: "check-circle-2", label: "Guaranteed", keywords: "verified tick promise ok done", icon: CheckCircle2 },
  { name: "headphones", label: "Concierge", keywords: "support help stylist care call", icon: Headphones },
  { name: "phone", label: "Call Us", keywords: "phone contact video call appointment", icon: Phone },
  { name: "mail", label: "Email Support", keywords: "message enquiry email contact", icon: Mail },
  { name: "heart", label: "Loved", keywords: "wishlist wedding bridal care favourite", icon: Heart },
  { name: "star", label: "Top Rated", keywords: "rating review best quality star", icon: Star },
  { name: "gift", label: "Gift Ready", keywords: "packaging bridal gift luxury box", icon: Gift },
  { name: "clock", label: "Fast Dispatch", keywords: "time hours express quick delivery", icon: Clock },
  { name: "map-pin", label: "Boutique", keywords: "store showroom location address", icon: MapPin },
  { name: "zap", label: "Instant", keywords: "fast quick express live rate", icon: Zap },
  { name: "sun", label: "Gold Shine", keywords: "lustre polish gold sun bright", icon: Sun },
];

const ICON_BY_NAME = new Map<string, TrustIconOption>(
  TRUST_ICON_OPTIONS.map((opt) => [opt.name, opt])
);

export function normalizeIconKey(raw: string | undefined | null): string {
  return (raw ?? "").trim().toLowerCase().replace(/[\s_]+/g, "-");
}

export function resolveTrustIcon(raw: string | undefined | null): TrustIconOption | null {
  const key = normalizeIconKey(raw);
  if (!key) return null;
  return ICON_BY_NAME.get(key) ?? null;
}

function getSuggestedIcons(raw: string): TrustIconOption[] {
  const normalized = normalizeIconKey(raw);
  if (!normalized) return [];
  const compact = normalized.replace(/-/g, "");
  const singular = normalized.endsWith("s") ? normalized.slice(0, -1) : normalized;

  return TRUST_ICON_OPTIONS.filter((opt) => {
    const optCompact = opt.name.replace(/-/g, "");
    return (
      opt.name === singular ||
      opt.name.includes(normalized) ||
      normalized.includes(opt.name) ||
      optCompact.includes(compact) ||
      compact.includes(optCompact) ||
      opt.keywords.toLowerCase().includes(normalized) ||
      opt.keywords.toLowerCase().includes(singular)
    );
  }).slice(0, 3);
}

interface LucideIconPickerProps {
  value: string;
  onChange: (nextIconName: string) => void;
}

export function LucideIconPicker({ value, onChange }: LucideIconPickerProps) {
  const [search, setSearch] = useState("");
  const [showCustom, setShowCustom] = useState(false);

  const normalizedValue = normalizeIconKey(value);
  const selectedMatch = resolveTrustIcon(value);
  const suggestions = useMemo(
    () => (normalizedValue && !selectedMatch ? getSuggestedIcons(normalizedValue) : []),
    [normalizedValue, selectedMatch]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return TRUST_ICON_OPTIONS;
    const singular = q.endsWith("s") ? q.slice(0, -1) : q;
    return TRUST_ICON_OPTIONS.filter(
      (opt) =>
        opt.name.includes(q) ||
        opt.name.includes(singular) ||
        opt.label.toLowerCase().includes(q) ||
        opt.keywords.toLowerCase().includes(q) ||
        opt.keywords.toLowerCase().includes(singular)
    );
  }, [search]);

  const PreviewIcon = selectedMatch?.icon ?? HelpCircle;

  return (
    <div className="space-y-3">
      {/* Live Preview Header */}
      <div
        className={cn(
          "flex items-center gap-3 rounded-xl border p-3 transition",
          selectedMatch
            ? "border-[#D9C49A] bg-[#FAF8F5]"
            : normalizedValue
            ? "border-amber-300 bg-amber-50/70"
            : "border-[#141414]/12 bg-[#FAF8F5]/60"
        )}
      >
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border",
            selectedMatch
              ? "border-[#D9C49A] bg-[#F4EFE4] text-[#9A7B3E]"
              : "border-amber-300 bg-white text-amber-600"
          )}
        >
          <PreviewIcon className="h-5 w-5" strokeWidth={1.75} />
        </span>

        <div className="min-w-0 flex-1">
          {selectedMatch ? (
            <>
              <p className="truncate text-xs font-semibold text-[#141414]">
                {selectedMatch.label}{" "}
                <span className="font-mono font-normal text-[#6B655D]">
                  ({selectedMatch.name})
                </span>
              </p>
              <p className="text-[11px] font-medium text-emerald-700">
                ✓ Valid Lucide icon — ready for storefront
              </p>
            </>
          ) : normalizedValue ? (
            <>
              <p className="truncate text-xs font-semibold text-amber-900">
                <span className="font-mono">{normalizedValue}</span> is not in the verified icon list
              </p>
              {suggestions.length > 0 ? (
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-amber-800">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  <span>Did you mean:</span>
                  {suggestions.map((s) => (
                    <button
                      key={s.name}
                      type="button"
                      onClick={() => onChange(s.name)}
                      className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#141414] hover:border-[#B89758] hover:bg-[#F4EFE4]"
                    >
                      <s.icon className="h-3 w-3 text-[#9A7B3E]" />
                      {s.name}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-amber-800">
                  Pick an icon below to avoid a broken icon on the storefront.
                </p>
              )}
            </>
          ) : (
            <p className="text-xs text-[#6B655D]">Select an icon from the grid below.</p>
          )}
        </div>
      </div>

      {/* Search filter */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B655D]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search icon (e.g. gem, hallmark, exchange, delivery)..."
          className={cn(inputClass, "py-2 pl-9 text-xs")}
        />
      </div>

      {/* Clickable Visual Grid */}
      <div className="max-h-56 overflow-y-auto rounded-xl border border-[#141414]/10 bg-white p-2">
        {filtered.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#6B655D]">
            No matching icons for &ldquo;{search}&rdquo;. Try another keyword.
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
            {filtered.map((opt) => {
              const Icon = opt.icon;
              const selected = normalizedValue === opt.name;
              return (
                <button
                  key={opt.name}
                  type="button"
                  onClick={() => onChange(opt.name)}
                  title={`${opt.label} (${opt.name})`}
                  className={cn(
                    "relative flex flex-col items-center justify-center gap-1.5 rounded-xl border px-1.5 py-2.5 text-center transition",
                    selected
                      ? "border-[#141414] bg-[#141414] text-[#D9C49A]"
                      : "border-[#141414]/8 bg-[#FAF8F5]/60 text-[#141414] hover:border-[#B89758] hover:bg-[#F4EFE4]/60"
                  )}
                >
                  {selected && (
                    <span className="absolute right-1 top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#B89758] text-[#141414]">
                      <Check className="h-2.5 w-2.5" strokeWidth={3} />
                    </span>
                  )}
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span
                    className={cn(
                      "w-full truncate font-mono text-[9px] leading-tight",
                      selected ? "text-[#D9C49A]" : "text-[#6B655D]"
                    )}
                  >
                    {opt.name}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Optional manual kebab-case override */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => setShowCustom((prev) => !prev)}
          className="text-[11px] font-medium text-[#6B655D] underline-offset-2 hover:text-[#141414] hover:underline"
        >
          {showCustom ? "Hide custom icon input" : "Or enter a custom Lucide icon name"}
        </button>

        {showCustom && (
          <input
            id="cms-icon"
            type="text"
            value={value}
            onChange={(e) => onChange(normalizeIconKey(e.target.value))}
            placeholder="shield-check, gem, refresh-cw, truck"
            className={cn(inputClass, "font-mono text-xs")}
          />
        )}
      </div>
    </div>
  );
}
