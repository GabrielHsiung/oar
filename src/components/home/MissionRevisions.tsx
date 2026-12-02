"use client";

import { ChevronDown, History } from "lucide-react";
import { useState } from "react";
import { Card, ListRow } from "@/components/ui/App";
import { cn } from "@/lib/cn";
import { formatClock, formatDateShort, toDateKey } from "@/lib/dates";
import { getProfile } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import { MISSION_FIELD_LABEL } from "./labels";

/** 共同使命的修改紀錄（C-3、PRD §5.2）：不無聲改變原本的約定。點一列展開原本／修改後 */
export function MissionRevisions({ roomId }: { roomId: string }) {
  const { state } = usePrototype();
  const [openId, setOpenId] = useState<string | null>(null);
  const revisions = state.missionRevisions
    .filter((r) => r.roomId === roomId)
    .sort((a, b) => b.editedAt.localeCompare(a.editedAt));

  if (revisions.length === 0) {
    return (
      <Card className="py-1.5">
        <ListRow icon={History} tone="sand" title="沒有修改過" subtitle="從出發到現在都是原本的約定" />
      </Card>
    );
  }

  return (
    <Card className="py-1.5">
      <ul className="divide-y divide-line">
        {revisions.map((r) => {
          const who = r.editedBy === state.currentUserId ? "我" : (getProfile(state, r.editedBy)?.displayName ?? "管理員");
          const open = openId === r.id;
          return (
            <li key={r.id}>
              <ListRow
                icon={History}
                tone="sun"
                title={`${who} 修改「${MISSION_FIELD_LABEL[r.field]}」`}
                subtitle={`${formatDateShort(toDateKey(new Date(r.editedAt)))} ${formatClock(r.editedAt)}`}
                onClick={() => setOpenId(open ? null : r.id)}
                chevron={false}
                trailing={
                  <ChevronDown size={18} className={cn("shrink-0 text-ink-300 transition-transform", open && "rotate-180")} aria-hidden />
                }
              />
              {open && (
                <div className="mb-3 space-y-2 pl-14">
                  <p className="rounded-2xl bg-sand-100 px-3 py-2 text-[14px] leading-relaxed whitespace-pre-line text-ink-500 line-through decoration-ink-300">
                    {r.before || "（空白）"}
                  </p>
                  <p className="rounded-2xl bg-leaf-50 px-3 py-2 text-[14px] leading-relaxed whitespace-pre-line text-ink-900">
                    {r.after || "（空白）"}
                  </p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
