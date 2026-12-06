"use client";

import { ProfileAvatar } from "@/components/ui/Avatar";
import { Sheet } from "@/components/ui/Sheet";
import { getProfile, reactionsOf } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ID, PostKind } from "@/lib/types";

/** 誰回應了：頭像＋名字＋表情。focus 的那個表情排最前面 */
export function ReactorsSheet({
  open,
  onClose,
  kind,
  targetId,
  focus,
}: {
  open: boolean;
  onClose: () => void;
  kind: PostKind;
  targetId: ID;
  focus?: string | null;
}) {
  const { state } = usePrototype();
  const groups = reactionsOf(state, kind, targetId);
  const ordered = focus ? [...groups.filter((g) => g.emoji === focus), ...groups.filter((g) => g.emoji !== focus)] : groups;
  const rows = ordered.flatMap((g) => g.userIds.map((userId) => ({ userId, emoji: g.emoji })));

  return (
    <Sheet open={open} onClose={onClose} title={rows.length ? `${rows.length} 個回應` : "回應"}>
      {rows.length ? (
        <ul className="space-y-1">
          {rows.map(({ userId, emoji }) => {
            const p = getProfile(state, userId);
            const me = userId === state.currentUserId;
            return (
              <li key={`${userId}-${emoji}`} className="flex items-center gap-3 rounded-2xl py-2">
                <ProfileAvatar profile={p} size="md" />
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink-900">
                  {p?.displayName ?? "成員"}
                  {me && <span className="ml-1 text-[13px] font-normal text-ink-500">（我）</span>}
                </span>
                <span className="text-[26px] leading-none" aria-label={`回應 ${emoji}`}>
                  {emoji}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="py-6 text-center text-[13px] text-ink-500">還沒有人回應</p>
      )}
    </Sheet>
  );
}
