import { useEffect, useState } from "react";
import { deviceTimeZone } from "@paipai/core/dates";
import { useMe } from "@/features/settings/hooks";
import { clockIn, TIMEZONES, zoneCity } from "@/features/settings/prefs";
import { ChoiceRow, Group, SettingsPage } from "@/features/settings/ui";
import { haptics } from "@/lib/haptics";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { useT } from "@/i18n";

/** 每 30 秒換一次的「現在」（時鐘顯示用） */
function useNow(ms: number) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

/**
 * 設定 › 時區。預設「自動」跟著這台裝置；出國、或手機時區跟生活時區不一樣時才需要手動選。
 * 影響：「今天」從哪一刻開始算、每日提醒的時區。存在 profile.timezone（null＝自動）。
 */
export default function TimezoneScreen() {
  const { tr } = useT();
  const toast = useToast();
  const now = useNow(30_000);
  const { me, actions } = useMe();
  const current = me?.timezone ?? null;
  const device = deviceTimeZone();
  const extra = current && !TIMEZONES.some((z) => z.tz === current) ? current : null;

  const choose = (tz: string | null) => {
    if (tz === current) return;
    const r = actions.updateProfile({ timezone: tz });
    if (!r.ok) {
      haptics.warning();
      return toast(r.error);
    }
    toast(tz ? tr("settings.timeZoneSetTo", { zoneCity: zoneCity(tz) }) : tr("settings.timeZoneBackToAutomatic"));
  };

  const Clock = ({ tz }: { tz: string }) => (
    <Text variant="callout" color="textMuted" tabular>
      {clockIn(tz, now)}
    </Text>
  );

  return (
    <SettingsPage title={tr("settings.timeZone")}>
      <Group inset={18} footer={tr("settings.whenTodayStartsAndWhen")}>
        <ChoiceRow title={tr("settings.automatic")} subtitle={tr("settings.followThisDevice", { zoneCity: zoneCity(device) })} selected={!current} onSelect={() => choose(null)} trailing={<Clock tz={device} />} />
      </Group>
      <Group title={tr("settings.commonTimeZones")} inset={18}>
        {[...(extra ? [{ tz: extra, city: zoneCity(extra), region: extra }] : []), ...TIMEZONES].map((z) => (
          <ChoiceRow key={z.tz} title={z.city} subtitle={z.region} selected={current === z.tz} onSelect={() => choose(z.tz)} trailing={<Clock tz={z.tz} />} />
        ))}
      </Group>
    </SettingsPage>
  );
}
