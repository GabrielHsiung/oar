"use client";

import { BellRing, Check, Hand } from "lucide-react";
import { Switch } from "@/components/settings/ToggleRow";
import { Card, IconTile } from "@/components/ui/App";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Profile } from "@/lib/types";

const GAPS: { value: number; label: string; hint?: string }[] = [
  { value: 0, label: "誰都可以隨時敲我" },
  { value: 60, label: "同一個人 1 分鐘一次" },
  { value: 600, label: "同一個人 10 分鐘一次" },
  { value: 3600, label: "同一個人 1 小時一次" },
  { value: -1, label: "不接受敲", hint: "朋友會看到「目前不接受敲一下」" },
];

/** 「我」頁：被敲一下的設定（多久能被同一個人敲一次、要不要推播） */
export function NudgeSettings({ profile }: { profile: Profile }) {
  const { actions } = usePrototype();
  const toast = useToast();
  const gap = profile.nudgeGapSeconds ?? 0;
  const push = profile.nudgePush ?? true;
  const off = gap === -1;

  const save = (patch: { nudgeGapSeconds?: number; nudgePush?: boolean }, msg: string) => {
    const r = actions.updateProfile(patch);
    if (!r.ok) return toast(r.error, "error");
    toast(msg, "success");
  };

  return (
    <Card className="pt-4 pb-1.5">
      <div className="flex items-center gap-3">
        <IconTile icon={Hand} tone="sun" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold text-ink-900">被敲一下</p>
          <p className="text-[13px] leading-snug text-ink-500">朋友長按你的頭像就能敲你</p>
        </div>
      </div>

      <div className="mt-3 flex flex-col" role="radiogroup" aria-label="誰可以敲我、多久一次">
        {GAPS.map((g) => {
          const on = g.value === gap;
          return (
            <button
              key={g.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => !on && save({ nudgeGapSeconds: g.value }, g.value === -1 ? "已關閉敲一下" : `已設定：${g.label}`)}
              className={cn(
                "flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors active:opacity-70",
                on ? "bg-sea-50" : "hover:bg-sand-50",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full ring-2 transition-colors",
                  on ? "bg-sea-500 text-white ring-sea-500" : "ring-ink-300",
                )}
              >
                {on && <Check size={14} strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block text-[15px]", on ? "font-semibold text-ink-900" : "text-ink-700")}>{g.label}</span>
                {g.hint && on && <span className="block text-[12px] text-ink-500">{g.hint}</span>}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-2 border-t border-line/70" />
      <button
        type="button"
        role="switch"
        aria-checked={push && !off}
        disabled={off}
        onClick={() => save({ nudgePush: !push }, push ? "被敲時不推播，只留在通知裡" : "被敲時會推播通知你")}
        className="flex min-h-14 w-full items-center gap-3 py-2.5 text-left active:opacity-70 disabled:opacity-50"
      >
        <IconTile icon={BellRing} tone={push && !off ? "leaf" : "sand"} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold text-ink-900">被敲時推播通知我</span>
          <span className="block truncate text-[13px] text-ink-500">
            {off ? "目前不接受敲一下" : push ? "手機會跳通知" : "只留在 App 的通知裡"}
          </span>
        </span>
        <Switch on={push && !off} />
      </button>
    </Card>
  );
}
