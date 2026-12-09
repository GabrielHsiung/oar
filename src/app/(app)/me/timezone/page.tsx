"use client";

import { ChoiceRow, SettingsGroup, SettingsPage } from "@/components/settings/Grouped";
import { clockIn, TIMEZONES, zoneCity } from "@/components/settings/prefs";
import { useToast } from "@/components/ui/Toast";
import { deviceTimeZone } from "@/lib/dates";
import { useNow } from "@/lib/hooks/useNow";
import { getProfile } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";

/**
 * 設定 › 時區。預設「自動」跟著這台裝置；出國、或手機時區跟生活時區不一樣時才需要手動選。
 * 影響：「今天」從哪一刻開始算、新加入旅程的每日提醒時區（已加入的提醒也會一起換）。
 */
export default function TimezonePage() {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const now = useNow(30_000);
  const me = getProfile(state, state.currentUserId);
  const current = me?.timezone ?? null;
  const device = deviceTimeZone();
  const extra = current && !TIMEZONES.some((z) => z.tz === current) ? current : null;

  const choose = (tz: string | null) => {
    if (tz === current) return;
    const r = actions.updateProfile({ timezone: tz });
    if (!r.ok) return toast(r.error, "error");
    toast(tz ? `時區改成${zoneCity(tz)}` : "時區改回自動", "success");
  };

  return (
    <SettingsPage title="時區">
      <SettingsGroup footer="「今天」從幾點開始算、每日提醒什麼時候響，都會照這個時區。">
        <ChoiceRow
          title="自動"
          subtitle={`跟著這台裝置：${zoneCity(device)}`}
          selected={!current}
          onSelect={() => choose(null)}
          trailing={<span className="tabular text-[14px] text-ink-500">{clockIn(device, now)}</span>}
        />
      </SettingsGroup>

      <SettingsGroup title="常用時區">
        {[...(extra ? [{ tz: extra, city: zoneCity(extra), region: extra }] : []), ...TIMEZONES].map((z) => (
          <ChoiceRow
            key={z.tz}
            title={z.city}
            subtitle={z.region}
            selected={current === z.tz}
            onSelect={() => choose(z.tz)}
            trailing={<span className="tabular text-[14px] text-ink-500">{clockIn(z.tz, now)}</span>}
          />
        ))}
      </SettingsGroup>
    </SettingsPage>
  );
}
