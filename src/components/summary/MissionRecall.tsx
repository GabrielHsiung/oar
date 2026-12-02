import { Check, Compass, Gift, Target } from "lucide-react";
import { toLines } from "@/components/home/labels";
import { Card, IconTile } from "@/components/ui/App";
import type { Room } from "@/lib/types";

/** 回顧當初的共同目標、出發初衷、希望留下的成果 */
export function MissionRecall({ room }: { room: Room }) {
  const outcomes = toLines(room.expectedOutcome);
  return (
    <div className="space-y-3">
      <Card>
        <div className="flex items-start gap-3">
          <IconTile icon={Target} tone="sea" size="sm" />
          <p className="min-w-0 flex-1 text-[16px] font-bold leading-snug text-ink-900">{room.mission}</p>
        </div>
        {room.motivation.trim() && (
          <div className="mt-3 flex items-start gap-3">
            <IconTile icon={Compass} tone="sea" size="sm" />
            <p className="min-w-0 flex-1 text-[15px] leading-relaxed whitespace-pre-line text-ink-700">{room.motivation}</p>
          </div>
        )}
      </Card>
      {outcomes.length > 0 && (
        <Card>
          <div className="mb-3 flex items-center gap-2.5">
            <IconTile icon={Gift} tone="sun" size="sm" />
            <h3 className="text-[13px] font-semibold text-ink-500">希望留下的成果</h3>
          </div>
          <ul className="space-y-2">
            {outcomes.map((line, i) => (
              <li key={i} className="flex items-start gap-2.5 text-[15px] leading-snug text-ink-900">
                <span className="mt-px inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-leaf-100 text-leaf-600" aria-hidden>
                  <Check size={13} strokeWidth={3} />
                </span>
                {line}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
