"use client";

import { ClipboardCheck, PenLine } from "lucide-react";
import { Card, IconTile, ListRow, Pill } from "@/components/ui/App";
import { formatDateShort } from "@/lib/dates";
import { getProfile, localDateOf, quizQuestionsOf, quizScore, roomQuizzes } from "@/lib/selectors";
import type { ID, PrototypeState } from "@/lib/types";
import { isClosed, quizStatusText } from "./compute";

/** 小測驗／反思：全部（新到舊），附我的作答狀態 */
export function QuizList({ s, roomId, admin }: { s: PrototypeState; roomId: ID; admin: boolean }) {
  const quizzes = roomQuizzes(s, roomId);
  if (!quizzes.length) {
    return (
      <Card className="flex items-center gap-3">
        <IconTile icon={PenLine} tone="sand" />
        <p className="flex-1 text-[14px] leading-relaxed text-ink-500">
          {admin ? "還沒有小測驗。出幾題一起回顧這週吧！" : "還沒有小測驗，房主出題後會出現在這裡。"}
        </p>
      </Card>
    );
  }
  return (
    <Card className="py-1.5">
      <ul className="divide-y divide-line">
        {quizzes.map((q) => {
          const score = quizScore(s, q.id);
          const closed = isClosed(q);
          const qs = quizQuestionsOf(s, q.id);
          const hasChoice = qs.some((x) => x.kind === "choice");
          const by = getProfile(s, q.createdBy)?.displayName ?? "房主";
          const mine = q.createdBy === s.currentUserId;
          const tone = score.submitted ? "leaf" : closed || mine ? "sand" : "sun";
          return (
            <li key={q.id}>
              <ListRow
                href={`/r/${roomId}/quiz/${q.id}`}
                icon={hasChoice ? ClipboardCheck : PenLine}
                tone={hasChoice ? "sea" : "coral"}
                title={q.title}
                subtitle={`${by} · ${formatDateShort(localDateOf(q.createdAt))} · ${qs.length} 題${q.closesOn ? ` · ${closed ? "已截止" : `${formatDateShort(q.closesOn)} 截止`}` : ""}`}
                trailing={
                  <Pill tone={tone} className="shrink-0">
                    {quizStatusText(score, closed, mine)}
                  </Pill>
                }
              />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
