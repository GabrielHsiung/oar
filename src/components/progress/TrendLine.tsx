import { formatAmount } from "@/lib/format";
import type { WeekCompare } from "./compute";

/** 最近 7 天 vs 前 7 天平均的一句話，不加激勵語 */
export function TrendLine({ data, unit }: { data: WeekCompare | null; unit: string }) {
  if (!data) return <p className="text-[13px] text-ink-500">累積幾天之後，這裡會出現每週的比較。</p>;

  const recent = `最近 7 天平均每天 ${formatAmount(data.recentAvg, unit)}`;
  let tail = "";
  if (data.prevAvg !== null) {
    const diff = data.recentAvg - data.prevAvg;
    const step = unit === "分鐘" ? 1 : 0.1;
    if (Math.abs(diff) < step) tail = "，和前 7 天差不多";
    else tail = `，比前 7 天${diff > 0 ? "多" : "少"} ${formatAmount(Math.abs(diff), unit)}`;
  }

  return (
    <div>
      <p className="text-[15px] leading-relaxed text-ink-900">
        {recent}
        {tail}。
      </p>
      <p className="mt-1 text-[13px] text-ink-500">不含今天{data.prevAvg === null ? "；旅程還不滿兩週，先只看最近 7 天" : ""}。</p>
    </div>
  );
}
