"use client";

import { useRef, useState } from "react";
import { Film, Loader2, Trash2, UploadCloud } from "lucide-react";
import { uploadService } from "@/lib/api/services";
import { ApiClientError } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import { ImagePreview } from "./ImagePreview";
import { inputClass } from "./FormField";

interface MediaUploadFieldProps {
  value: string;
  onChange: (value: string) => void;
  accept?: "image" | "video";
  label?: string;
  error?: string;
  placeholder?: string;
  previewAlt?: string;
}

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB before resize
const MAX_VIDEO_BYTES = 30 * 1024 * 1024; // 30 MB

function compressImageToDataUrl(file: File, maxDimension = 1400, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read selected image file."));
    reader.onload = () => {
      const src = typeof reader.result === "string" ? reader.result : "";
      if (!src) {
        reject(new Error("Empty image data."));
        return;
      }

      // Preserve SVG or small GIF as-is
      if (file.type === "image/svg+xml" || file.type === "image/gif") {
        resolve(src);
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(src);
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outputMime = file.type === "image/png" ? "image/png" : "image/jpeg";
        resolve(canvas.toDataURL(outputMime, quality));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export function MediaUploadField({
  value,
  onChange,
  accept = "image",
  error,
  placeholder = "https://...",
  previewAlt = "Uploaded preview",
}: MediaUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{
    tone: "error" | "info";
    text: string;
  } | null>(null);
  const [showUrlFallback, setShowUrlFallback] = useState(false);

  const isVideo = accept === "video";
  const acceptAttr = isVideo ? "video/mp4" : "image/png,image/jpeg,image/webp,image/gif,image/svg+xml";

  const handleFile = async (file: File) => {
    setStatusNotice(null);

    if (isVideo && file.type !== "video/mp4") {
      setStatusNotice({ tone: "error", text: "Please select an MP4 video file." });
      return;
    }
    if (!isVideo && !file.type.startsWith("image/")) {
      setStatusNotice({ tone: "error", text: "Please select an image file (JPG, PNG, WebP, GIF)." });
      return;
    }

    const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (file.size > maxBytes) {
      setStatusNotice({
        tone: "error",
        text: `File is too large. Max allowed size is ${isVideo ? "30 MB" : "8 MB"}.`,
      });
      return;
    }

    setUploading(true);
    try {
      const res = await uploadService.uploadFile(file);

      const uploadData = res.data;
      const nestedFile =
        uploadData?.file && typeof uploadData.file === "object"
          ? (uploadData.file as Record<string, unknown>)
          : null;
      const directUrl = [
        uploadData?.url,
        uploadData?.secure_url,
        uploadData?.fileUrl,
        nestedFile?.url,
        nestedFile?.secure_url,
      ].find((candidate): candidate is string => typeof candidate === "string" && candidate.length > 0);

      if (directUrl) {
        onChange(directUrl);
        setStatusNotice({ tone: "info", text: `Uploaded "${file.name}" successfully.` });
      } else if (uploadData?.uploadUrl && typeof uploadData.uploadUrl === "string") {
        // Upload binary directly to presigned URL (S3 / R2 / Cloudinary)
        const putRes = await fetch(uploadData.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": file.type },
          body: file,
        });
        if (!putRes.ok) {
          throw new Error("Upload to cloud storage failed.");
        }
        onChange(uploadData.uploadUrl.split("?")[0]);
        setStatusNotice({ tone: "info", text: `Uploaded "${file.name}" successfully.` });
      } else {
        throw new Error("Upload did not return a file URL.");
      }
    } catch (err) {
      // Backend returns 501 until Cloudinary/S3 is configured
      const isNotConfigured =
        err instanceof ApiClientError && (err.statusCode === 501 || err.statusCode === 404);

      if (isNotConfigured && !isVideo) {
        try {
          const dataUrl = await compressImageToDataUrl(file);
          onChange(dataUrl);
          setStatusNotice({
            tone: "info",
            text: `Selected "${file.name}" locally. Cloud storage is not configured yet.`,
          });
        } catch {
          setStatusNotice({ tone: "error", text: "Failed to read image file locally." });
        }
      } else if (isNotConfigured && isVideo) {
        setStatusNotice({
          tone: "error",
          text: "Video uploads are not configured yet. Please paste an MP4 URL below for now.",
        });
        setShowUrlFallback(true);
      } else {
        setStatusNotice({
          tone: "error",
          text:
            err instanceof Error
              ? err.message
              : "Upload failed. You can also paste an external URL below.",
        });
      }
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept={acceptAttr}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />

      {value ? (
        <div className="flex items-center gap-3 rounded-xl border border-[#141414]/12 bg-[#FAF8F5]/70 p-2.5">
          {isVideo ? (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-[#D9C49A]/60 bg-[#F4EFE4] text-[#9A7B3E]">
              <Film className="h-5 w-5" />
            </div>
          ) : (
            <ImagePreview src={value} alt={previewAlt} className="h-14 w-14" rounded="rounded-lg" />
          )}

          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-[#141414]">
              {value.startsWith("data:") ? "Image selected from device" : value}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                className="rounded-lg border border-[#D9C49A] bg-white px-2.5 py-1 text-[11px] font-medium text-[#84662E] transition hover:bg-[#141414] hover:border-[#141414] hover:text-white"
              >
                {uploading ? "Uploading..." : "Replace File"}
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setStatusNotice(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-rose-600 transition hover:bg-rose-50"
              >
                <Trash2 className="h-3 w-3" />
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void handleFile(file);
          }}
          className={cn(
            "flex w-full cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition",
            dragging
              ? "border-[#B89758] bg-[#F4EFE4]/60"
              : error
              ? "border-rose-400 bg-rose-50/40"
              : "border-[#D9C49A] bg-[#FAF8F5]/70 hover:border-[#B89758] hover:bg-[#F4EFE4]/50"
          )}
        >
          {uploading ? (
            <Loader2 className="h-5 w-5 animate-spin text-[#B89758]" />
          ) : (
            <UploadCloud className="h-5 w-5 text-[#B89758]" strokeWidth={1.7} />
          )}
          <p className="mt-2 text-xs font-medium text-[#141414]">
            {uploading
              ? "Uploading file..."
              : isVideo
              ? "Click to choose MP4 video or drag & drop"
              : "Click to choose image or drag & drop"}
          </p>
          <p className="mt-0.5 text-[11px] text-[#6B655D]">
            {isVideo ? "MP4 · Max 30 MB" : "JPG, PNG, WebP, GIF · Max 8 MB"}
          </p>
        </button>
      )}

      {statusNotice && (
        <p
          className={cn(
            "text-[11px] leading-snug",
            statusNotice.tone === "error" ? "font-medium text-rose-600" : "text-[#84662E]"
          )}
        >
          {statusNotice.text}
        </p>
      )}

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setShowUrlFallback((prev) => !prev)}
          className="text-[11px] font-medium text-[#6B655D] underline-offset-2 hover:text-[#141414] hover:underline"
        >
          {showUrlFallback ? "Hide URL input" : "Or paste an external URL"}
        </button>
      </div>

      {showUrlFallback && (
        <input
          type="url"
          value={value.startsWith("data:") ? "" : value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={inputClass}
        />
      )}
    </div>
  );
}
