import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface FormFieldProps {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  required,
  className,
  children,
}: FormFieldProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label
        htmlFor={htmlFor}
        className="text-xs font-medium tracking-wide text-[#141414]/85"
      >
        {label}
        {required && <span className="ml-0.5 text-[#B89758]">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-xs font-medium text-rose-600">{error}</p>
      ) : hint ? (
        <p className="text-[11px] text-[#6B655D]">{hint}</p>
      ) : null}
    </div>
  );
}

export const inputClass =
  "w-full rounded-xl border border-[#141414]/12 bg-white px-3.5 py-2.5 text-sm text-[#141414] placeholder:text-[#6B655D]/60 transition focus:border-[#B89758] focus:outline-none focus:ring-2 focus:ring-[#B89758]/20 disabled:cursor-not-allowed disabled:bg-[#FAF8F5] disabled:opacity-65";

export const inputErrorClass = "border-rose-400 focus:border-rose-500 focus:ring-rose-200";
