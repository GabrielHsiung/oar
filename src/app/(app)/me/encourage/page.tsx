"use client";

import { pickEncouragement } from "@paipai/core/encourage";
import { EncourageLine, useEncouragePrefs, writeEncouragePrefs } from "@/components/encourage/Encourage";
import { SettingsGroup, SettingsPage } from "@/components/settings/Grouped";
import { Switch } from "@/components/settings/ToggleRow";
import { todayKey } from "@/lib/dates";
import { haptics } from "@/lib/haptics";

function Toggle({ title, subtitle, on, onChange }: { title: string; subtitle: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => {
        haptics.selection();
        onChange(!on);
      }}
      className="flex w-full items-center gap-3 px-4 py-3 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] text-ink-900">{title}</span>
        <span className="mt-0.5 block text-[13px] text-ink-500">{subtitle}</span>
      </span>
      <Switch on={on} />
    </button>
  );
}

/** 設定 › 每日一句 */
export default function EncouragePage() {
  const prefs = useEncouragePrefs();
  const sample = pickEncouragement("daily", todayKey());
  return (
    <SettingsPage title="每日一句">
      <div className="mt-6 flex flex-col items-center rounded-[1.25rem] bg-white px-6 py-6 text-center shadow-[var(--shadow-card)]">
        <p className="text-[12px] font-semibold tracking-wide text-sea-600">今天的一句</p>
        {prefs.enabled ? (
          <EncourageLine ctx="daily" className="mt-2 [&>span:first-child]:text-[17px] [&>span:first-child]:text-ink-900" />
        ) : (
          <p className="mt-2 text-[17px] text-ink-300">{sample.text}</p>
        )}
        {prefs.enabled && prefs.showVerse && <p className="mt-3 text-[12px] text-ink-500">點一下看出處</p>}
      </div>
      <SettingsGroup footer="計時的時候、抵達的時候、休息的日子，會輕輕出現一句鼓勵的話，每天都不一樣。這些話的意思來自聖經，點一下可以看到原本的經文（和合本）。">
        <Toggle title="顯示每日一句" subtitle="在計時、抵達、休息時出現" on={prefs.enabled} onChange={(v) => writeEncouragePrefs({ enabled: v })} />
        <Toggle title="點開看出處" subtitle="點一下句子，顯示經文與章節" on={prefs.showVerse} onChange={(v) => writeEncouragePrefs({ showVerse: v })} />
      </SettingsGroup>
    </SettingsPage>
  );
}
