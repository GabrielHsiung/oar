"use client";

import { Check, Lock } from "lucide-react";
import { useState } from "react";
import { PlusBadge } from "@/components/plus/PlusBadge";
import { PlusSheet } from "@/components/plus/PlusSheet";
import { cn } from "@/lib/cn";
import { ThemeArt } from "./ThemeArt";
import { getTheme, THEMES, type ThemeId } from "./themes";

/**
 * 「特別主題」一排預覽（建房精靈的封面步驟、房間設定）。
 * - 第一格「一般」＝不用主題（用上面選的封面）
 * - 免費版：主題照樣看得到、可以點開預覽，右上一個小鎖；點了跳 Plus 說明
 */
export function ThemePicker({
  value,
  onChange,
  locked,
  plain,
}: {
  value: string | null;
  onChange: (id: ThemeId | null) => void;
  locked: boolean;
  /** 「一般」那格的縮圖（目前的封面） */
  plain: React.ReactNode;
}) {
  const [peek, setPeek] = useState<ThemeId | null>(null);
  const peekTheme = getTheme(peek);

  return (
    <div>
      <div className="mb-2.5 flex items-center gap-2 px-1">
        <h3 className="text-[15px] font-bold text-ink-900">特別主題</h3>
        <PlusBadge />
        {locked && <span className="ml-auto text-[12px] text-ink-500">點一下預覽</span>}
      </div>
      <div
        role="radiogroup"
        aria-label="特別主題"
        className="-mx-4 flex snap-x scroll-px-4 gap-2.5 overflow-x-auto px-4 pt-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <Swatch label="一般" selected={!value} onClick={() => onChange(null)}>
          {plain}
        </Swatch>
        {THEMES.map((t) => (
          <Swatch
            key={t.id}
            label={t.name}
            selected={value === t.id}
            locked={locked}
            onClick={() => (locked ? setPeek(t.id) : onChange(t.id))}
          >
            <ThemeArt theme={t.id} className="h-full w-full" />
          </Swatch>
        ))}
      </div>

      <PlusSheet
        open={Boolean(peek)}
        onClose={() => setPeek(null)}
        title={peekTheme ? `「${peekTheme.name}」主題` : "特別主題"}
        art={
          peekTheme && (
            <div className="w-full overflow-hidden rounded-3xl shadow-[var(--shadow-card)]">
              <ThemeArt theme={peekTheme.id} animated className="aspect-[9/4] h-auto w-full" />
            </div>
          )
        }
      >
        {peekTheme?.line}。特別主題是 Plus 的功能，整個房間會換上專屬的畫面與配色。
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
      className="group w-[6.25rem] shrink-0 snap-start text-left focus-visible:outline-none"
    >
      <span
        className={cn(
          "relative block aspect-[4/5] overflow-hidden rounded-2xl bg-sand-100 shadow-[var(--shadow-card)] transition-transform group-active:scale-95 group-focus-visible:outline-2 group-focus-visible:outline-sea-500",
          selected && "ring-[3px] ring-sea-500 ring-offset-2 ring-offset-white",
        )}
      >
        {children}
        {selected && (
          <span className="absolute top-1.5 right-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-sea-500 text-white shadow" aria-hidden>
            <Check size={14} strokeWidth={3} />
          </span>
        )}
        {locked && !selected && (
          <span className="absolute top-1.5 right-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-ink-900/55 text-white backdrop-blur-sm" aria-hidden>
            <Lock size={12} strokeWidth={2.6} />
          </span>
        )}
      </span>
      <span className={cn("mt-1.5 block text-center text-[13px] font-semibold", selected ? "text-sea-700" : "text-ink-700")}>{label}</span>
    </button>
  );
}
