"use client";

import { Camera, Loader2, X } from "lucide-react";
import { useRef, useState } from "react";
import { Photo } from "@/components/ui/Photo";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { uploadPhoto } from "@/lib/photos";

/**
 * 紀錄用的拍照按鈕：跟 ui/PhotoPicker 一樣（手機可直接拍照、自動壓縮上傳），
 * 但多了 onBusyChange，讓表單在上傳中停用送出。
 * TODO(main)：PhotoPicker 加上 onBusyChange 後可改回共用元件。
 */
export function PhotoField({
  value,
  onChange,
  onBusyChange,
  roomId,
  userId,
  size = "sm",
  className,
}: {
  value: string | null;
  onChange: (ref: string | null) => void;
  onBusyChange?: (busy: boolean) => void;
  roomId: string;
  userId: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusyState] = useState(false);
  const toast = useToast();
  const box = size === "sm" ? "h-12 w-12" : "h-20 w-20";

  const setBusy = (b: boolean) => {
    setBusyState(b);
    onBusyChange?.(b);
  };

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
    <div className={cn("relative inline-flex shrink-0", className)}>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => void pick(e.target.files?.[0])}
      />
      {value ? (
        <>
          <Photo refValue={value} className={cn(box, "rounded-2xl")} alt="這筆紀錄的照片" />
          <button
            type="button"
            aria-label="移除照片"
            onClick={() => onChange(null)}
            className="absolute -top-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-ink-900 text-white shadow after:absolute after:-inset-2.5 after:content-['']"
          >
            <X size={14} />
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          aria-label={busy ? "照片上傳中" : "拍照或選照片"}
          title="拍照"
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 rounded-2xl border-2 border-dashed border-sand-300 bg-white text-ink-500 transition-transform active:scale-95",
            box,
          )}
        >
          {busy ? <Loader2 size={20} className="animate-spin" /> : <Camera size={size === "sm" ? 20 : 24} />}
          {size === "md" && <span className="text-[11px]">{busy ? "上傳中" : "照片"}</span>}
        </button>
      )}
    </div>
  );
}

/** 小備忘＋照片一列：左相機、右輸入框（數量型、自由紀錄共用） */
export function NotePhotoRow({
  note,
  onNote,
  photo,
  onPhoto,
  onBusyChange,
  roomId,
  userId,
  placeholder = "小備忘（選填）",
  trailing,
}: {
  note: string;
  onNote: (v: string) => void;
  photo: string | null;
  onPhoto: (ref: string | null) => void;
  onBusyChange?: (busy: boolean) => void;
  roomId: string;
  userId: string;
  placeholder?: string;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2">
      <PhotoField value={photo} onChange={onPhoto} onBusyChange={onBusyChange} roomId={roomId} userId={userId} />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        maxLength={200}
        value={note}
        onChange={(e) => onNote(e.target.value)}
        className="h-12 min-w-0 flex-1 rounded-full bg-sand-100 px-4 text-[15px] text-ink-900 placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-sea-400"
      />
      {trailing}
    </div>
  );
}
