/** 數字格式：1050 → 「1,050」；小數最多一位 */
export function formatNumber(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return rounded.toLocaleString("zh-TW", { maximumFractionDigits: 1 });
}

/** 分鐘 → 「1 小時 20 分」「45 分鐘」 */
export function formatMinutes(minutes: number): string {
  const total = Math.round(minutes);
  if (total < 60) return `${total} 分鐘`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m === 0 ? `${h} 小時` : `${h} 小時 ${m} 分`;
}

/** 秒 → 「00:25:08」計時器顯示 */
export function formatStopwatch(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (v: number) => String(v).padStart(2, "0");
  return `${pad(h)}:${pad(m)}:${pad(sec)}`;
}

/** 依單位顯示數值：分鐘用時數格式，其他用「35 章」 */
export function formatAmount(value: number, unit: string): string {
  if (unit === "分鐘") return formatMinutes(value);
  return `${formatNumber(value)} ${unit}`;
}

/** 0.6432 → 「64%」 */
export function formatPercent(ratio: number): string {
  return `${Math.floor(ratio * 100)}%`;
}
