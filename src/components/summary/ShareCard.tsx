import { Voyage } from "@/components/boat/Voyage";
import { formatDateFull } from "@/lib/dates";
import { formatAmount, formatPercent } from "@/lib/format";
import type { JourneySummary } from "./compute";

/** 可截圖的成果卡（純 HTML/CSS）。圖片分享在 Phase 5 */
export function ShareCard({ summary }: { summary: JourneySummary }) {
  const { room, progress, totalDays, members, journalCount } = summary;
  const total =
    room.goalType === "checklist" ? `${progress.completed} ${progress.unit}` : formatAmount(progress.completed, progress.unit);

  return (
    <figure className="mx-auto max-w-sm overflow-hidden rounded-3xl bg-white ring-1 ring-line" aria-label="旅程成果卡">
      <div className="bg-sea-50 px-5 pt-5 pb-3">
        <p className="text-[12px] font-medium tracking-wider text-sea-600">同航 OAR・旅程成果</p>
        <p className="mt-1 text-lg font-semibold text-ink-900">{room.name}</p>
        <p className="tabular text-[12px] text-ink-500">
          {formatDateFull(room.startDate)} – {formatDateFull(room.endDate)}
        </p>
        <Voyage className="mt-3" position={progress.boatPosition} arrived={progress.finished} />
      </div>
      <div className="px-5 py-4">
        <p className="text-[15px] leading-relaxed text-ink-700">{room.mission}</p>
        <ul className="mt-4 grid grid-cols-4 gap-2 text-center">
          {[
            [`${members.length}`, "位夥伴"],
            [`${totalDays}`, "天"],
            [formatPercent(progress.ratio), "完成率"],
            [`${journalCount}`, "篇心得"],
          ].map(([v, l]) => (
            <li key={l}>
              <p className="tabular text-lg font-semibold text-ink-900">{v}</p>
              <p className="text-[12px] text-ink-500">{l}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-center text-[13px] text-ink-500">一起累積了 {total}</p>
      </div>
      <figcaption className="border-t border-line px-5 py-3 text-center text-[15px] font-medium text-leaf-600">
        {room.status === "ended" ? "我們一起完成了這段旅程。" : "我們正一起往前划。"}
      </figcaption>
    </figure>
  );
}
