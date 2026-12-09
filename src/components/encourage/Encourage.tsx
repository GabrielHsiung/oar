"use client";

/**
 * 每日一句（網頁版）：一行白話鼓勵；點一下才淡入經文與出處。
 * 偏好存在這台裝置（oar:encourage）。內容與挑選規則在 @paipai/core/encourage。
 */
import { useState, useSyncExternalStore } from "react";
import {
  DEFAULT_ENCOURAGE_PREFS,
  pickEncouragement,
  type EncourageContext,
  type EncouragePrefs,
} from "@paipai/core/encourage";
import { cn } from "@/lib/cn";
import { todayKey } from "@/lib/dates";
import { haptics } from "@/lib/haptics";
import { usePrototype } from "@/lib/store/prototype-store";

const KEY = "oar:encourage";
const listeners = new Set<() => void>();
let cache: { raw: string | null; prefs: EncouragePrefs } | null = null;

function read(): EncouragePrefs {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    /* 讀不到就用預設 */
  }
  if (cache && cache.raw === raw) return cache.prefs;
  let prefs = DEFAULT_ENCOURAGE_PREFS;
  try {
    if (raw) prefs = { ...DEFAULT_ENCOURAGE_PREFS, ...(JSON.parse(raw) as Partial<EncouragePrefs>) };
  } catch {
    /* 壞掉就用預設 */
  }
  cache = { raw, prefs };
  return prefs;
}

export function writeEncouragePrefs(patch: Partial<EncouragePrefs>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), ...patch }));
  } catch {
    /* 存不了就算了 */
  }
  listeners.forEach((l) => l());
}

export function useEncouragePrefs(): EncouragePrefs {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => DEFAULT_ENCOURAGE_PREFS,
  );
}

/**
 * 一行鼓勵。tone="onPhoto" 用在照片／深色底上（白字＋陰影），預設用在淺色底。
 * salt：同一天不同場合想換一句時傳（例如計時的 session id）。
 */
export function EncourageLine({
  ctx,
  salt = "",
  tone = "light",
  className,
}: {
  ctx: EncourageContext;
  salt?: string;
  tone?: "light" | "onPhoto";
  className?: string;
}) {
  const { state } = usePrototype();
  const prefs = useEncouragePrefs();
  const [open, setOpen] = useState(false);
  if (!prefs.enabled) return null;
  const e = pickEncouragement(ctx, todayKey(), state.currentUserId ?? "", salt);
  const onPhoto = tone === "onPhoto";

  const body = (
    <>
      <span className={cn("block text-[13px] leading-snug font-medium", onPhoto ? "snap-shadow-text text-white/90" : "text-ink-500")}>
        {e.text}
      </span>
      {prefs.showVerse && (
        <span
          className={cn(
            "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
            open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
          )}
          aria-hidden={!open}
        >
          <span className="overflow-hidden">
            <span className={cn("mt-1 block text-[12px] leading-relaxed", onPhoto ? "snap-shadow-text text-white/80" : "text-ink-500")}>
              「{e.verse}」
              <span className="ml-1 whitespace-nowrap">— {e.ref}</span>
            </span>
          </span>
        </span>
      )}
    </>
  );

  if (!prefs.showVerse) return <p className={cn("max-w-[22rem] text-center", className)}>{body}</p>;
  return (
    <button
      type="button"
      onClick={(ev) => {
        ev.stopPropagation();
        haptics.selection();
        setOpen((v) => !v);
      }}
      className={cn("pointer-events-auto max-w-[22rem] text-center", className)}
      aria-expanded={open}
      aria-label={open ? `${e.text}。${e.verse}，${e.ref}` : `${e.text}（點一下看出處）`}
    >
      {body}
    </button>
  );
}

/** 只要白話那一句（慶祝訊息下面用）；使用者關掉每日一句時回傳 undefined */
export function encourageText(ctx: EncourageContext, userId: string, salt = ""): string | undefined {
  if (!read().enabled) return undefined;
  return pickEncouragement(ctx, todayKey(), userId, salt).text;
}
