"use client";

import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  widthClass?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  widthClass = "max-w-xl",
  children,
  footer,
}: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-title"
    >
      <div
        className="fixed inset-0 bg-[#141414]/45 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        className={cn(
          "animate-drawer-in relative z-10 flex h-full w-full flex-col border-l border-[#141414]/10 bg-white shadow-[0_0_48px_rgba(20,20,20,0.18)]",
          widthClass
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#141414]/8 px-6 py-4">
          <div>
            <h2 id="drawer-title" className="font-editorial text-2xl font-semibold text-[#141414]">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-xs text-[#6B655D]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#6B655D] transition hover:bg-[#FAF8F5] hover:text-[#141414]"
            aria-label="Close panel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2.5 border-t border-[#141414]/8 bg-[#FAF8F5]/80 px-6 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
