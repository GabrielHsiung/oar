"use client";

import { Flag } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/Layout";
import { formatRelative } from "@/lib/dates";
import { useNow } from "@/lib/hooks/useNow";
import { getProfile } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ActivityLog } from "@/lib/types";
import { activityText, SYSTEM_ACTIVITIES } from "./labels";
import { ReactionBar } from "./ReactionBar";

/** 今日動態（C-1、PRD §9.3）：輕量的活動紀錄，不是聊天室 */
export function ActivityFeed({ activities }: { activities: ActivityLog[] }) {
  const { state } = usePrototype();
  const now = useNow(30_000);

  if (activities.length === 0) {
    return <EmptyState title="還沒有動態" body="有人開始任務或留下心得時，會出現在這裡。" />;
  }

  return (
    <ul className="divide-y divide-line">
      {activities.map((a) => {
        const profile = getProfile(state, a.userId);
        const isMe = a.userId === state.currentUserId;
        const system = SYSTEM_ACTIVITIES.includes(a.activityType);
        const name = isMe ? "我" : (profile?.displayName ?? "夥伴");
        const preview = a.activityType === "journal_shared" && a.metadata.preview ? String(a.metadata.preview) : null;

        return (
          <li key={a.id} className="flex gap-3 py-3">
            {a.activityType === "milestone" ? (
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-leaf-100 text-leaf-600" aria-hidden>
                <Flag size={18} />
              </span>
            ) : profile ? (
              <Avatar name={profile.displayName} tone={profile.avatarTone} size="sm" />
            ) : null}
            <div className="min-w-0 flex-1">
              <p className="text-[15px] leading-snug text-ink-900">
                {a.activityType === "milestone" ? (
                  <span className="font-medium text-leaf-600">{activityText(a)}，大家一起走到這裡了</span>
                ) : (
                  <>
                    <span className="font-medium">{name}</span> {activityText(a)}
                  </>
                )}
              </p>
              {preview && <p className="mt-0.5 line-clamp-2 text-[13px] leading-relaxed text-ink-500">「{preview}」</p>}
              <p className="mt-0.5 text-[12px] text-ink-500">{formatRelative(a.createdAt, now)}</p>
              {!system && <ReactionBar activity={a} />}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
