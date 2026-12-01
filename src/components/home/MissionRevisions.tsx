"use client";

import { formatClock, formatDateLong, toDateKey } from "@/lib/dates";
import { getProfile } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import { MISSION_FIELD_LABEL } from "./labels";

/** 共同使命的修改紀錄（C-3、PRD §5.2）：不無聲改變原本的約定 */
export function MissionRevisions({ roomId }: { roomId: string }) {
  const { state } = usePrototype();
  const revisions = state.missionRevisions
    .filter((r) => r.roomId === roomId)
    .sort((a, b) => b.editedAt.localeCompare(a.editedAt));

  if (revisions.length === 0) {
    return <p className="text-[13px] text-ink-500">這份約定從出發到現在都沒有修改過。</p>;
  }

  return (
    <ol className="space-y-4">
      {revisions.map((r) => {
        const who = r.editedBy === state.currentUserId ? "我" : (getProfile(state, r.editedBy)?.displayName ?? "管理員");
        return (
          <li key={r.id} className="border-l-2 border-sand-300 pl-3">
            <p className="text-[13px] text-ink-500">
              {formatDateLong(toDateKey(new Date(r.editedAt)))} {formatClock(r.editedAt)}・{who}修改了「{MISSION_FIELD_LABEL[r.field]}」
            </p>
            <p className="mt-1.5 text-[13px] text-ink-500">原本</p>
            <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink-500 line-through decoration-ink-300">{r.before || "（空白）"}</p>
            <p className="mt-1.5 text-[13px] text-ink-500">修改後</p>
            <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink-900">{r.after || "（空白）"}</p>
          </li>
        );
      })}
    </ol>
  );
}
