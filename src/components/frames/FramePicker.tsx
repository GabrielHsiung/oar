"use client";

/* eslint-disable @next/next/no-img-element -- 照片是簽名網址／data URL */
import { Check, Lock, Sparkles } from "lucide-react";
import { useState } from "react";
import { PlusBadge } from "@/components/plus/PlusBadge";
import { PlusSheet } from "@/components/plus/PlusSheet";
import { usePlan } from "@/components/plus/usePlan";
import { ThemeArt } from "@/components/themes/ThemeArt";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatDateShort, todayKey } from "@/lib/dates";
import { FRAMES, getFrame, isFrameId, type FrameId } from "@/lib/frames";
import { usePhotoUrl } from "@/lib/photos";
import { getProfile, snapFeed } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import { PhotoFrame } from "./PhotoFrame";

/** 預覽用的照片：我最近的一張 → 朋友最近的一張 → 插畫 */
function Sample({ refValue, className }: { refValue: string | null; className?: string }) {
  const url = usePhotoUrl(refValue);
  if (url) return <img src={url} alt="" draggable={false} className={cn("absolute inset-0 h-full w-full object-cover select-none", className)} />;
  return <ThemeArt theme="sunset" className={cn("absolute inset-0 h-full w-full", className)} />;
}

/**
 * 設定 › 我的相框：上面大大的即時預覽，下面一格一格挑。
 * Plus：挑好按「使用這個相框」；免費版：一樣可以點來預覽（格子上有小鎖），按「使用」時說明 Plus。
 */
export function FramePicker() {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const { isPlus } = usePlan();
  const me = getProfile(state, state.currentUserId);
  const saved: FrameId | null = isFrameId(me?.frame) ? me.frame : null;
  const [preview, setPreview] = useState<FrameId | null>(isPlus ? saved : "polaroid");
  const [plusOpen, setPlusOpen] = useState(false);

  const feed = snapFeed(state);
  const sample = (feed.find((p) => p.userId === state.currentUserId) ?? feed[0])?.photo ?? null;
  const info = getFrame(preview);
  const inUse = isPlus && preview === saved;

  const apply = () => {
    if (!isPlus) return setPlusOpen(true);
    const r = actions.updateProfile({ frame: preview });
    if (!r.ok) return toast(r.error, "error");
    toast(preview ? `換上「${info?.name}」了，朋友看到你的照片都會有` : "已拿掉相框", "success");
  };

  return (
    <div>
      {/* 即時預覽 */}
      <div className="mt-5 px-6">
        <div className="relative aspect-square w-full overflow-hidden rounded-[28px] bg-sand-200 shadow-[var(--shadow-float)]">
          <Sample refValue={sample} />
          <PhotoFrame key={preview ?? "none"} frame={preview} date={formatDateShort(todayKey())} className="anim-in" />
        </div>
      </div>
      <div className="mt-4 text-center">
        <p className="flex items-center justify-center gap-1.5 text-[18px] font-bold text-ink-900">
          {info?.name ?? "不使用相框"}
          {info && !isPlus && <PlusBadge size="xs" />}
        </p>
        <p className="mt-0.5 text-[14px] text-ink-500">{info?.line ?? "照片保持原本的樣子"}</p>
      </div>

      {/* 選項 */}
      <div role="radiogroup" aria-label="我的相框" className="mt-5 grid grid-cols-4 gap-x-2.5 gap-y-3">
        <Swatch label="不使用" selected={preview === null} onClick={() => setPreview(null)}>
          <Sample refValue={sample} />
        </Swatch>
        {FRAMES.map((f) => (
          <Swatch key={f.id} label={f.name} selected={preview === f.id} locked={!isPlus} onClick={() => setPreview(f.id)}>
            <Sample refValue={sample} />
            <PhotoFrame frame={f.id} />
          </Swatch>
        ))}
      </div>

      <button
        type="button"
        onClick={apply}
        disabled={inUse}
        className="press mt-6 flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-ink-900 text-[16px] font-bold text-white disabled:bg-white disabled:text-leaf-600 disabled:shadow-[var(--shadow-card)]"
      >
        {inUse ? (
          <>
            <Check size={18} strokeWidth={3} aria-hidden />
            {preview ? "使用中" : "目前沒有使用相框"}
          </>
        ) : isPlus ? (
          preview ? "使用這個相框" : "不使用相框"
        ) : (
          <>
            <Sparkles size={17} className="text-sun-400" aria-hidden />
            升級 Plus 就能使用
          </>
        )}
      </button>
      <p className="mt-3 px-2 text-center text-[13px] leading-relaxed text-ink-500">
        選好之後，朋友在動態、限時動態看到你的每一張照片，都會套上這個相框。
      </p>

      <PlusSheet
        open={plusOpen}
        onClose={() => setPlusOpen(false)}
        title="我的相框"
        art={
          <div className="relative aspect-square w-40 overflow-hidden rounded-3xl shadow-[var(--shadow-card)]">
            <Sample refValue={sample} />
            <PhotoFrame frame={preview ?? "polaroid"} />
          </div>
        }
      >
        {info ? `「${info.name}」是 Plus 的相框。` : ""}升級 Plus，朋友看到你的每一張照片都會套上你選的相框。
      </PlusSheet>
    </div>
  );
}

function Swatch({
  label,
  selected,
  locked,
  onClick,
  children,
}: {
  label: string;
  selected: boolean;
  locked?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={locked ? `${label}（Plus）` : label}
      onClick={onClick}
      className="group min-w-0 text-left focus-visible:outline-none"
    >
      <span
        className={cn(
          "relative block aspect-square overflow-hidden rounded-2xl bg-sand-100 shadow-[var(--shadow-card)] transition-transform group-active:scale-95 group-focus-visible:outline-2 group-focus-visible:outline-sea-500",
          selected && "ring-[3px] ring-sea-500 ring-offset-2 ring-offset-mist",
        )}
      >
        {children}
        {locked && (
          <span className="absolute right-1 bottom-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-ink-900/60 text-white backdrop-blur-sm" aria-hidden>
            <Lock size={10} strokeWidth={2.8} />
          </span>
        )}
      </span>
      <span className={cn("mt-1.5 block truncate text-center text-[12px] font-semibold", selected ? "text-sea-700" : "text-ink-700")}>{label}</span>
    </button>
  );
}
