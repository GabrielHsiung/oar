"use client";

import { useState } from "react";
import { LoaderCircle, Share2 } from "lucide-react";
import { Voyage } from "@/components/boat/Voyage";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { formatAmount, formatPercent } from "@/lib/format";
import { dateRangeText, totalActiveDays, type JourneySummary } from "./compute";
import { shareCardImage, type ShareCardData } from "./share-image";

function totalOf({ room, progress }: JourneySummary): string {
  return room.goalType === "checklist" ? `${progress.completed} ${progress.unit}` : formatAmount(progress.completed, progress.unit);
}

/** 成果卡與圖片共用的資料（J-3） */
export function shareCardData(summary: JourneySummary): ShareCardData {
  const { room, progress, totalDays, members, journalCount } = summary;
  const ended = room.status === "ended";
  return {
    roomName: room.name,
    dateRange: dateRangeText(summary),
    mission: room.mission,
    ongoing: !ended,
    boatPosition: progress.boatPosition,
    arrived: progress.finished,
    stats: [
      { value: `${members.length}`, label: "位夥伴" },
      { value: `${totalDays}`, label: "天" },
      progress.enabled ? { value: formatPercent(progress.ratio), label: "完成率" } : { value: `${totalActiveDays(summary)}`, label: "人天行動" },
      { value: `${journalCount}`, label: "篇心得" },
    ],
    totalText: `一起累積了 ${totalOf(summary)}`,
    closing: ended ? "我們一起完成了這段旅程。" : "我們正一起往前划。",
  };
}

/** 「分享成果卡」：產生 1080×1350 PNG，能分享檔案就分享，否則下載 */
export function ShareCardButton({ summary }: { summary: JourneySummary }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function onClick() {
    if (busy) return;
    setBusy(true);
    try {
      const result = await shareCardImage(shareCardData(summary));
      if (result === "downloaded") toast("成果卡已下載", "success");
    } catch {
      toast("成果卡產生失敗，請再試一次", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button block size="lg" variant="secondary" onClick={onClick} disabled={busy} aria-busy={busy}>
      {busy ? <LoaderCircle size={18} className="animate-spin" /> : <Share2 size={18} />}
      {busy ? "成果卡產生中…" : "分享成果卡"}
    </Button>
  );
}

/** 畫面上的成果卡（純 HTML/CSS）；圖片版見 share-image.ts */
export function ShareCard({ summary }: { summary: JourneySummary }) {
  const { room, progress, totalDays, members, journalCount } = summary;
  const total = totalOf(summary);

  return (
    <figure className="mx-auto max-w-sm overflow-hidden rounded-3xl bg-white shadow-[var(--shadow-card)]" aria-label="旅程成果卡">
      <div className="bg-sea-50 px-5 pt-5 pb-3">
        <p className="text-[12px] font-medium tracking-wider text-sea-600">拍拍 Paipai・旅程成果</p>
        <p className="mt-1 text-lg font-semibold text-ink-900">{room.name}</p>
        <p className="tabular text-[12px] text-ink-500">
          {dateRangeText(summary)}
        </p>
        <Voyage className="mt-3" position={progress.boatPosition} arrived={progress.finished} />
      </div>
      <div className="px-5 py-4">
        <p className="text-[15px] leading-relaxed text-ink-700">{room.mission}</p>
        <ul className="mt-4 grid grid-cols-4 gap-2 text-center">
          {[
            [`${members.length}`, "位夥伴"],
            [`${totalDays}`, "天"],
            progress.enabled ? [formatPercent(progress.ratio), "完成率"] : [`${totalActiveDays(summary)}`, "人天行動"],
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
