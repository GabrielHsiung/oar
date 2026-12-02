"use client";

/* eslint-disable @next/next/no-img-element -- 簽名網址與 data URL 不適合 next/image */
import { ImageIcon, X } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";
import { usePhotoUrl } from "@/lib/photos";

/** 顯示一張照片參照；點擊可放大 */
export function Photo({
  refValue,
  alt = "照片",
  className,
  zoomable = true,
}: {
  refValue: string | null | undefined;
  alt?: string;
  className?: string;
  zoomable?: boolean;
}) {
  const url = usePhotoUrl(refValue);
  const [open, setOpen] = useState(false);
  if (!refValue) return null;
  return (
    <>
      <button
        type="button"
        disabled={!zoomable || !url}
        onClick={() => setOpen(true)}
        aria-label="放大照片"
        className={cn("relative block overflow-hidden rounded-2xl bg-sand-200", className)}
      >
        {url ? (
          <img src={url} alt={alt} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-ink-300">
            <ImageIcon size={24} />
          </span>
        )}
      </button>
      {open &&
        url &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="照片"
            className="fixed inset-0 z-[60] flex items-center justify-center bg-ink-900/90 p-4"
            onClick={() => setOpen(false)}
          >
            <img src={url} alt={alt} className="max-h-full max-w-full rounded-2xl object-contain" />
            <button
              type="button"
              aria-label="關閉"
              onClick={() => setOpen(false)}
              className="absolute top-4 right-4 flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-white"
            >
              <X size={22} />
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}
