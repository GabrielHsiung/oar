/**
 * 設定頁的小工具：只存在這台裝置的偏好（語言、觸感）、時區顯示、被敲間隔、提醒時間的文字。
 * 和網頁 src/components/settings/prefs.ts 同一套選項與文案。
 */
import { useCallback, useSyncExternalStore } from "react";
import { deviceTimeZone } from "@paipai/core/dates";
import { hapticsEnabled, setHapticsEnabled } from "@/lib/haptics";
import { localized, tr } from "@/i18n";

/* 語言：見 src/i18n（useLanguagePref、APP_LOCALES）。 */

/* ───────── 觸感回饋 ───────── */

const hapticListeners = new Set<() => void>();
export function useHapticsPref(): [boolean, (v: boolean) => void] {
  const on = useSyncExternalStore(
    (l) => {
      hapticListeners.add(l);
      return () => hapticListeners.delete(l);
    },
    hapticsEnabled,
  );
  const set = useCallback((v: boolean) => {
    setHapticsEnabled(v);
    hapticListeners.forEach((l) => l());
  }, []);
  return [on, set];
}

/* ───────── 時區 ───────── */

/** 常用時區（台灣使用者最常去、最常有朋友在的地方）；其他的照樣支援「自動」 */
export const TIMEZONES: { tz: string; city: string; region: string }[] = localized(() => [
  { tz: "Asia/Taipei", city: tr("settings.taipei"), region: tr("settings.taiwan") },
  { tz: "Asia/Hong_Kong", city: tr("settings.hongKong"), region: tr("settings.hongKong") },
  { tz: "Asia/Shanghai", city: tr("settings.shanghai"), region: tr("settings.china") },
  { tz: "Asia/Tokyo", city: tr("settings.tokyo"), region: tr("settings.japan") },
  { tz: "Asia/Seoul", city: tr("settings.seoul"), region: tr("settings.southKorea") },
  { tz: "Asia/Singapore", city: tr("settings.singapore"), region: tr("settings.singapore") },
  { tz: "Asia/Bangkok", city: tr("settings.bangkok"), region: tr("settings.thailand") },
  { tz: "Australia/Sydney", city: tr("settings.sydney"), region: tr("settings.australia") },
  { tz: "Europe/London", city: tr("settings.london"), region: tr("settings.uk") },
  { tz: "Europe/Paris", city: tr("settings.paris"), region: tr("settings.france") },
  { tz: "America/New_York", city: tr("settings.newYork"), region: tr("settings.usEast") },
  { tz: "America/Los_Angeles", city: tr("settings.losAngeles"), region: tr("settings.usWest") },
  { tz: "America/Vancouver", city: tr("settings.vancouver"), region: tr("settings.canada") },
]);

/** Asia/Taipei → 台北；不在清單裡的顯示最後一段（例如 Africa/Mbabane → Mbabane） */
export function zoneCity(tz: string): string {
  return TIMEZONES.find((z) => z.tz === tz)?.city ?? tz.split("/").pop()?.replace(/_/g, " ") ?? tz;
}

/** 某個時區現在幾點（「下午 3:05」）；Hermes 的 Intl 不支援時區時回傳空字串 */
export function clockIn(tz: string, now: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit", hour12: false }).formatToParts(now);
    const h = Number(parts.find((p) => p.type === "hour")?.value ?? NaN) % 24;
    const m = parts.find((p) => p.type === "minute")?.value ?? "";
    if (!Number.isFinite(h) || !m) return "";
    return tr("settings.clockFormat", { period: h < 12 ? tr("settings.am") : tr("settings.pm"), h: h % 12 === 0 ? 12 : h % 12, mm: m });
  } catch {
    return "";
  }
}

/** 設定列上的值：「自動（台北）」或「東京」 */
export function timezoneSummary(tz: string | null | undefined): string {
  return tz ? zoneCity(tz) : tr("settings.automatic2", { zoneCity: zoneCity(deviceTimeZone()) });
}

/* ───────── 被敲一下 ───────── */

export const NUDGE_GAPS: { value: number; label: string; short: string; hint?: string }[] = localized(() => [
  { value: 0, label: tr("settings.anyoneCanKnockAnytime"), short: tr("settings.anytime") },
  { value: 60, label: tr("settings.onceAMinutePerPerson"), short: tr("settings.onceAMinute") },
  { value: 600, label: tr("settings.onceEvery10MinutesPer"), short: tr("settings.every10Minutes") },
  { value: 3600, label: tr("settings.onceAnHourPerPerson"), short: tr("settings.onceAnHour") },
  { value: -1, label: tr("settings.dontAcceptKnocks"), short: tr("settings.off2"), hint: tr("settings.friendsWillSeeNotAccepting") },
]);

export function nudgeSummary(gap: number | undefined): string {
  return NUDGE_GAPS.find((g) => g.value === (gap ?? 0))?.short ?? tr("common.custom");
}

/* ───────── 每日提醒時間 ───────── */

export const DEFAULT_REMINDER = "21:00";

/** "21:00" → 「晚上 9:00」 */
export function clockLabel(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const period = h < 5 ? tr("settings.am2") : h < 12 ? tr("settings.am") : h < 18 ? tr("settings.pm") : tr("settings.pm2");
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return tr("settings.clockFormat", { period, h: h12, mm: String(m).padStart(2, "0") });
}

export function toHHMM(minutes: number): string {
  const t = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

export function fromHHMM(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (Number.isFinite(h) ? h : 21) * 60 + (Number.isFinite(m) ? m : 0);
}
