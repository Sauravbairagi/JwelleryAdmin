"use client";

import { AlertTriangle, Loader2 } from "lucide-react";
import { Modal } from "./Modal";
import { cn } from "@/lib/utils";

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = true,
  loading = false,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={loading ? () => undefined : onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="rounded-xl border border-[#141414]/12 bg-white px-4 py-2 text-xs font-medium text-[#141414] transition hover:bg-[#FAF8F5] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={cn(
              "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium text-white transition disabled:opacity-60",
              destructive
                ? "bg-rose-600 hover:bg-rose-700"
                : "bg-[#141414] hover:bg-[#2a2a2a]"
            )}
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3.5">
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border",
            destructive
              ? "border-rose-200 bg-rose-50 text-rose-600"
              : "border-[#D9C49A] bg-[#F4EFE4] text-[#9A7B3E]"
          )}
        >
          <AlertTriangle className="h-5 w-5" />
        </span>
        <p className="text-sm leading-relaxed text-[#6B655D]">{description}</p>
      </div>
    </Modal>
  );
}
