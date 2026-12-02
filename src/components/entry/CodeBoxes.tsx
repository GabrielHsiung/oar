"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

/**
 * 6 格大方塊輸入（驗證碼、邀請碼）。
 * 底下是一個真正的 <input>（透明覆蓋整列），所以貼上整串、自動填入驗證碼、刪除都照原生行為；
 * 上面只是把每個字畫進方塊裡。value 的清理（只留數字／大寫）交給呼叫端的 onChange。
 */
export function CodeBoxes({
  id,
  value,
  onChange,
  length = 6,
  label,
  invalid,
  disabled,
  inputMode = "text",
  autoComplete = "off",
  autoCapitalize,
  pattern,
  autoFocus,
}: {
  id?: string;
  value: string;
  onChange: (raw: string) => void;
  length?: number;
  label: string;
  invalid?: boolean;
  disabled?: boolean;
  inputMode?: "text" | "numeric";
  autoComplete?: string;
  autoCapitalize?: string;
  pattern?: string;
  autoFocus?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const chars = value.split("").slice(0, length);
  const active = Math.min(chars.length, length - 1);

  return (
    <div className="relative">
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }} aria-hidden>
        {Array.from({ length }, (_, i) => {
          const ch = chars[i];
          const isActive = focused && i === active;
          return (
            <span
              key={i}
              className={cn(
                "tabular flex aspect-[4/5] max-h-16 items-center justify-center rounded-2xl bg-white font-mono text-2xl font-bold text-ink-900 shadow-[var(--shadow-card)] transition-shadow",
                ch && "text-sea-700",
                isActive && "ring-2 ring-sea-400",
                invalid && !isActive && "ring-2 ring-coral-400",
                disabled && "opacity-60",
              )}
            >
              {ch ?? (isActive ? <span className="h-7 w-0.5 animate-pulse rounded bg-sea-400" /> : "")}
            </span>
          );
        })}
      </div>
      <input
        id={id}
        aria-label={label}
        aria-invalid={invalid || undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode={inputMode}
        autoComplete={autoComplete}
        autoCapitalize={autoCapitalize}
        pattern={pattern}
        spellCheck={false}
        disabled={disabled}
        // 只有這個 input 會拿到焦點；保留比 length 多的空間讓貼上時能完整觸發 onChange 再由呼叫端截斷
        maxLength={length * 3}
        autoFocus={autoFocus}
        className="absolute inset-0 h-full w-full cursor-text rounded-2xl bg-transparent text-transparent caret-transparent outline-none selection:bg-transparent"
      />
    </div>
  );
}
