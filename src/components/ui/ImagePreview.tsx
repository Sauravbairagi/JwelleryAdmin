"use client";

import { useState } from "react";
import { Gem } from "lucide-react";
import { cn } from "@/lib/utils";

interface ImagePreviewProps {
  src?: string | null;
  alt: string;
  className?: string;
  rounded?: string;
}

export function ImagePreview({
  src,
  alt,
  className,
  rounded = "rounded-xl",
}: ImagePreviewProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showFallback = !src || !src.trim() || failedSrc === src;

  if (showFallback) {
    return (
      <div
        className={cn(
          "flex shrink-0 items-center justify-center border border-[#D9C49A]/50 bg-[#F4EFE4] text-[#B89758]",
          rounded,
          className
        )}
        title={alt}
      >
        <Gem className="h-4 w-4 opacity-80" strokeWidth={1.5} />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden border border-[#141414]/8 bg-[#FAF8F5]",
        rounded,
        className
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        className="h-full w-full object-cover"
        onError={() => setFailedSrc(src)}
      />
    </div>
  );
}
