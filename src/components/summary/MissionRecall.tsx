import { toLines } from "@/components/home/labels";
import type { Room } from "@/lib/types";

/** 回顧當初的共同使命與出發初衷（引用樣式）＋希望留下的成果 */
export function MissionRecall({ room }: { room: Room }) {
  const outcomes = toLines(room.expectedOutcome);
  return (
    <div className="space-y-5">
      <blockquote className="rounded-[var(--radius-card)] bg-sea-50 px-5 py-5">
        <p className="text-[13px] text-sea-700">我們想一起完成</p>
        <p className="mt-1 text-[16px] font-medium leading-relaxed text-ink-900">{room.mission}</p>
        <p className="mt-4 text-[13px] text-sea-700">出發的時候，我們是這樣想的</p>
        <p className="mt-1 border-l-2 border-sea-300 pl-3 text-[15px] leading-relaxed whitespace-pre-line text-ink-700">
          {room.motivation}
        </p>
      </blockquote>
      {outcomes.length > 0 && (
        <div>
          <p className="mb-2 text-[13px] text-ink-500">希望留下的成果</p>
          <ul className="space-y-1.5">
            {outcomes.map((line, i) => (
              <li key={i} className="flex gap-2 text-[15px] leading-relaxed text-ink-900">
                <span className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-leaf-500" aria-hidden />
                {line}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
