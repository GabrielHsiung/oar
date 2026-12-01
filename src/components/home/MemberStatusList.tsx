"use client";

import { Avatar } from "@/components/ui/Avatar";
import { cn } from "@/lib/cn";
import { formatAmount, formatNumber } from "@/lib/format";
import { useNow } from "@/lib/hooks/useNow";
import { getTask, sessionElapsedSeconds, type MemberToday } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import { MiniRing } from "./MiniRing";

/** 「8/20 分鐘」「2/6 項」 */
function partial(value: number, target: number, unit: string): string {
  return `${formatNumber(value)}/${formatAmount(target, unit)}`;
}

/** 今日成員狀態（C-1、PRD §9.1）。照加入順序，不排名 */
export function MemberStatusList({ members }: { members: MemberToday[] }) {
  const { state } = usePrototype();
  const now = useNow(15_000);

  return (
    <ul className="space-y-1">
      {members.map(({ member, status, main, session }) => {
        const isMe = member.userId === state.currentUserId;
        const sessionMin = session ? Math.floor(sessionElapsedSeconds(session, now) / 60) : 0;
        const sessionTask = session ? getTask(state, session.taskId) : undefined;
        const unit = main?.task.unit ?? "";

        let text: string;
        let tone = "text-ink-500";
        switch (status) {
          case "active":
            text = `正在${sessionTask?.title ?? "進行任務"}，已經 ${sessionMin} 分鐘`;
            tone = "text-sea-700";
            break;
          case "done":
            text = main && main.target > 0 ? `今日已完成・${formatAmount(main.value, unit)}` : "今日已完成";
            tone = "text-leaf-600";
            break;
          case "in_progress":
            text =
              session?.status === "paused"
                ? `暫停中，這次已累積 ${sessionMin} 分鐘`
                : main && main.target > 0
                  ? `今天做了一些・${partial(main.value, main.target, unit)}`
                  : "今天做了一些";
            tone = "text-ink-700";
            break;
          case "resting":
            text = "今天休息中";
            break;
          default:
            text = "今天尚未開始";
        }

        // 進行中的計時也算進今日完成率（同一個任務才算）
        let ratio = main?.ratio ?? 0;
        if (main && session && session.taskId === main.task.id && main.target > 0) {
          ratio = (main.value + sessionElapsedSeconds(session, now) / 60) / main.target;
        }
        const showRing = !!main && main.target > 0;

        return (
          <li key={member.id} className="flex items-center gap-3 py-2">
            <Avatar name={member.profile.displayName} tone={member.profile.avatarTone} status={status} />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-medium text-ink-900">
                {member.profile.displayName}
                {isMe && <span className="ml-1.5 text-[13px] font-normal text-ink-500">（我）</span>}
              </p>
              <p className={cn("truncate text-[13px]", tone)}>{text}</p>
            </div>
            {showRing && <MiniRing ratio={ratio} label={`今日完成 ${Math.floor(Math.min(ratio, 1) * 100)}%`} />}
          </li>
        );
      })}
    </ul>
  );
}
