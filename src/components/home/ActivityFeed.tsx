"use client";

import { Activity } from "lucide-react";
import { Card, IconTile, ListRow } from "@/components/ui/App";
import { formatRelative } from "@/lib/dates";
import { useNow } from "@/lib/hooks/useNow";
import { getProfile } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ActivityLog } from "@/lib/types";
import { ACTIVITY_ICON, activityShort, SYSTEM_ACTIVITIES } from "./labels";
import { ReactionBar } from "./ReactionBar";

/** 動態（C-1、PRD §9.3）：一行一筆，左邊類型圖示，右邊鼓勵按鈕。不是聊天室 */
export function ActivityFeed({ activities }: { activities: ActivityLog[] }) {
  const { state } = usePrototype();
  const now = useNow(30_000);

  if (activities.length === 0) {
    return (
      <Card className="flex items-center gap-3">
        <IconTile icon={Activity} tone="sand" />
        <p className="text-[15px] text-ink-500">還沒有動態</p>
      </Card>
    );
  }

  return (
    <Card className="py-1.5">
      <ul className="divide-y divide-line">
        {activities.map((a) => {
          const system = SYSTEM_ACTIVITIES.includes(a.activityType);
          const name = a.userId === state.currentUserId ? "我" : (getProfile(state, a.userId)?.displayName ?? "夥伴");
          const { Icon, tone } = ACTIVITY_ICON[a.activityType];
          const preview = a.activityType === "journal_shared" && a.metadata.preview ? String(a.metadata.preview) : null;
          const time = formatRelative(a.createdAt, now);

          return (
            <li key={a.id}>
              <ListRow
                leading={<IconTile icon={Icon} tone={tone} size="sm" />}
                title={
                  a.activityType === "milestone" || (a.activityType === "journey_ended" && a.metadata.reason === "goal") ? (
                    <span className="text-leaf-600">{activityShort(a)}</span>
                  ) : (
                    <>
                      {name} <span className="font-normal text-ink-700">{activityShort(a)}</span>
                    </>
                  )
                }
                subtitle={preview ? `${time} · 「${preview}」` : time}
                trailing={!system ? <ReactionBar activity={a} /> : undefined}
              />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
