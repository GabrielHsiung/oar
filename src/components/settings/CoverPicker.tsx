"use client";

import { Check } from "lucide-react";
import { CoverArt } from "@/components/art";
import { COVERS } from "@/components/room/RoomCover";
import { PhotoPicker } from "@/components/ui/PhotoPicker";
import { cn } from "@/lib/cn";
import type { CoverKey } from "@/lib/types";

const KEYS = Object.keys(COVERS) as CoverKey[];

function Selected() {
  return (
    <span className="absolute top-1.5 right-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-sea-500 text-white shadow" aria-hidden>
      <Check size={14} strokeWidth={3} />
    </span>
  );
}

/** 封面：6 種插畫縮圖＋上傳照片（有照片時優先用照片） */
export function CoverPicker({
  cover,
  photo,
  onCover,
  onPhoto,
  roomId,
  userId,
  themed = false,
}: {
  /** 有特別主題時，插畫都不算選中 */
  themed?: boolean;
  cover: CoverKey;
  photo: string | null;
  onCover: (c: CoverKey) => void;
  onPhoto: (ref: string | null) => void;
  roomId: string;
  userId: string;
}) {
  return (
    <div>
      <div role="radiogroup" aria-label="封面插畫" className="grid grid-cols-3 gap-2.5">
        {KEYS.map((key) => {
          const on = !photo && !themed && cover === key;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={COVERS[key].label}
              onClick={() => {
                onCover(key);
                if (photo) onPhoto(null);
              }}
              className={cn(
                "relative overflow-hidden rounded-2xl bg-white shadow-[var(--shadow-card)] transition-transform active:scale-95",
                on && "ring-[3px] ring-sea-500",
              )}
            >
              <CoverArt cover={key} className="aspect-[4/3] h-auto w-full rounded-none" />
              <span className="block py-1 text-[12px] font-medium text-ink-700">{COVERS[key].label}</span>
              {on && <Selected />}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex items-center gap-3 rounded-3xl bg-white p-3 shadow-[var(--shadow-card)]">
        <PhotoPicker value={photo} onChange={onPhoto} roomId={roomId} userId={userId} label="上傳" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold text-ink-900">{photo ? "使用我的照片" : "上傳照片"}</p>
          <p className="text-[13px] text-ink-500">{photo ? "點右上 × 換回插畫" : "拍一張或從相簿選"}</p>
        </div>
      </div>
    </div>
  );
}
