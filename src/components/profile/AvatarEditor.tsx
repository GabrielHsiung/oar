"use client";

import { Camera, Loader2, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { useToast } from "@/components/ui/Toast";
import { removePhoto, uploadAvatar } from "@/lib/photos";
import { usePrototype } from "@/lib/store/prototype-store";
import type { AvatarTone, Profile } from "@/lib/types";

/**
 * 大頭像（112px）＋換照片／移除。照片選好立刻上傳並存進個人資料。
 * compact：只有頭像（點頭像換照片），不顯示下面的按鈕列。
 */
export function AvatarEditor({ profile, name, tone, compact = false }: { profile: Profile; name: string; tone: AvatarTone; compact?: boolean }) {
  const { actions } = usePrototype();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const photo = profile.avatarPhoto;

  const save = (next: string | null) => {
    const r = actions.updateProfile({ avatarPhoto: next });
    if (!r.ok) {
      toast(r.error, "error");
      return false;
    }
    void removePhoto(photo).catch(() => {});
    return true;
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const ref = await uploadAvatar(file, profile.id);
      if (save(ref)) toast("頭像已更新", "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "頭像上傳失敗", "error");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const remove = () => {
    if (save(null)) toast("已移除照片", "info");
  };

  return (
    <div className="flex flex-col items-center">
      <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={(e) => void pick(e.target.files?.[0])} />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        aria-label="換照片"
        className="relative rounded-full transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sea-500"
      >
        <Avatar
          name={name || profile.displayName}
          tone={tone}
          photo={photo}
          size="xl"
          className="ring-[6px] ring-white shadow-[var(--shadow-float)]"
        />
        {busy && (
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-ink-900/40 text-white">
            <Loader2 size={32} className="animate-spin" aria-label="上傳中" />
          </span>
        )}
        <span
          className="absolute -right-1 -bottom-1 flex h-11 w-11 items-center justify-center rounded-full bg-snap text-white ring-4 ring-mist"
          aria-hidden
        >
          <Camera size={20} />
        </span>
      </button>

      {!compact && (
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={busy}
            className="inline-flex h-12 items-center gap-1.5 rounded-full bg-white px-4 text-[14px] font-semibold text-sea-700 shadow-[var(--shadow-card)] transition-transform active:scale-95 disabled:opacity-50"
          >
            <Camera size={18} aria-hidden />
            {busy ? "上傳中…" : "換照片"}
          </button>
          {photo && (
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              aria-label="移除照片"
              title="移除照片"
              className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white text-coral-700 shadow-[var(--shadow-card)] transition-transform active:scale-95 disabled:opacity-50"
            >
              <Trash2 size={18} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
