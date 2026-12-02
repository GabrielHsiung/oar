"use client";

import { Camera, Loader2, X } from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { uploadPhoto } from "@/lib/photos";
import { Photo } from "./Photo";
import { useToast } from "./Toast";

/**
 * 拍照／選照片按鈕。手機上會直接提供「拍照」或「相簿」。
 * 選好後自動壓縮並上傳，onChange 拿到照片參照（null = 移除）。
 */
export function PhotoPicker({
  value,
  onChange,
  roomId,
  userId,
  label = "照片",
  size = "md",
  className,
}: {
  value: string | null;
  onChange: (ref: string | null) => void;
  roomId: string;
  userId: string;
  label?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const box = size === "sm" ? "h-12 w-12 rounded-2xl" : "h-20 w-20 rounded-2xl";

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await uploadPhoto(file, roomId, userId));
    } catch (e) {
      toast(e instanceof Error ? e.message : "照片上傳失敗", "error");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className={cn("relative inline-flex", className)}>
      <input ref={input} type="file" accept="image/*" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} tabIndex={-1} />
      {value ? (
        <>
          <Photo refValue={value} className={box} />
          <button
            type="button"
            aria-label="移除照片"
            onClick={() => onChange(null)}
            className="absolute -top-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-ink-900 text-white shadow"
          >
            <X size={14} />
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          aria-label={`加${label}`}
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 border-2 border-dashed border-sand-300 bg-white text-ink-500 transition-transform active:scale-95",
            box,
          )}
        >
          {busy ? <Loader2 size={20} className="animate-spin" /> : <Camera size={size === "sm" ? 20 : 24} />}
          {size === "md" && <span className="text-[11px]">{busy ? "上傳中" : label}</span>}
        </button>
      )}
    </div>
  );
}
