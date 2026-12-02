"use client";

import { Check, CircleCheckBig, Clock, MessageCircleHeart, X } from "lucide-react";
import { CountUp } from "@/components/motion";
import { Card, ProgressRing } from "@/components/ui/App";
import { ProfileAvatar } from "@/components/ui/Avatar";
import { cn } from "@/lib/cn";
import { formatRelative } from "@/lib/dates";
import { answersFor, getProfile, type QuizScore } from "@/lib/selectors";
import type { ID, PrototypeState, QuizAnswer, QuizQuestion } from "@/lib/types";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

/** 分數圓環：x/y 對；沒有選擇題時顯示「已交出」 */
export function ScoreHero({ score, submitted }: { score: QuizScore; submitted: boolean }) {
  const has = score.choiceTotal > 0;
  const all = has && score.correct === score.choiceTotal;
  const ratio = has ? score.correct / score.choiceTotal : 1;
  const msg = !submitted
    ? "這份你沒有作答"
    : !has
      ? "謝謝你的分享！"
      : all
        ? "全部答對，太厲害了！"
        : score.correct >= score.choiceTotal / 2
          ? "很不錯！看看哪題可以再複習"
          : "一起把觀念補起來，下次會更好";
  return (
    <Card className="flex flex-col items-center py-6 text-center">
      <ProgressRing ratio={submitted ? ratio : 0} size={132} stroke={12} tone={all || !has ? "leaf" : "sea"} label={has ? `答對 ${score.correct} 題，共 ${score.choiceTotal} 題` : "已交出"}>
        {has ? (
          <span className="flex items-baseline text-ink-900">
            <span className="text-[38px] leading-none font-extrabold">
              <CountUp value={score.correct} />
            </span>
            <span className="text-[18px] font-bold text-ink-500">/{score.choiceTotal}</span>
          </span>
        ) : (
          <CircleCheckBig size={44} className="text-leaf-500" />
        )}
      </ProgressRing>
      {has && <p className="mt-2 text-[13px] font-semibold text-ink-500">答對題數</p>}
      <p className="mt-2 text-[18px] font-bold text-ink-900">{msg}</p>
    </Card>
  );
}

/** 某題大家的回答（小小的留言串） */
export function AnswerThread({ s, answers, me }: { s: PrototypeState; answers: QuizAnswer[]; me: ID }) {
  if (!answers.length) return <p className="text-[13px] text-ink-500">還沒有人寫。</p>;
  return (
    <ul className="space-y-3">
      {answers.map((a) => {
        const p = getProfile(s, a.userId);
        const mine = a.userId === me;
        return (
          <li key={a.id} className="flex gap-2.5">
            <ProfileAvatar profile={p} size="sm" className="mt-0.5" />
            <div className={cn("min-w-0 flex-1 rounded-2xl rounded-tl-md px-3 py-2", mine ? "bg-sea-50" : "bg-sand-100")}>
              <p className="flex items-baseline justify-between gap-2 text-[12px] text-ink-500">
                <span className="font-semibold text-ink-700">
                  {p?.displayName ?? "夥伴"}
                  {mine && "（我）"}
                </span>
                <span>{formatRelative(a.createdAt)}</span>
              </p>
              <p className="mt-0.5 text-[15px] leading-relaxed whitespace-pre-line text-ink-900">{a.text}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** 作答後逐題回顧：我的答案、正確答案、反思題大家的回答 */
export function QuestionReview({ s, questions, me, showOthers }: { s: PrototypeState; questions: QuizQuestion[]; me: ID; showOthers: boolean }) {
  return (
    <ol className="space-y-3">
      {questions.map((q, n) => {
        const all = answersFor(s, q.id);
        const mine = all.find((a) => a.userId === me);
        if (q.kind === "choice") {
          const known = q.correctIndex !== null;
          const right = known && mine?.choice === q.correctIndex;
          return (
            <li key={q.id}>
              <Card className="space-y-3">
                <div className="flex items-start gap-2">
                  <span className="text-[13px] font-bold text-ink-500">Q{n + 1}</span>
                  <p className="min-w-0 flex-1 text-[16px] leading-snug font-semibold text-ink-900">{q.prompt}</p>
                  {mine && known && (
                    <span
                      className={cn("inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full", right ? "bg-leaf-500 text-white" : "bg-coral-100 text-coral-700")}
                      role="img"
                      aria-label={right ? "答對" : "答錯"}
                    >
                      {right ? <Check size={16} strokeWidth={3} /> : <X size={16} strokeWidth={3} />}
                    </span>
                  )}
                </div>
                <ul className="space-y-1.5">
                  {q.options.map((o, i) => {
                    const isMine = mine?.choice === i;
                    const isCorrect = known && q.correctIndex === i;
                    return (
                      <li
                        key={i}
                        className={cn(
                          "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[15px]",
                          isCorrect ? "bg-leaf-100 text-ink-900" : isMine ? "bg-coral-100 text-ink-900" : "bg-sand-100 text-ink-700",
                        )}
                      >
                        <span className="w-4 text-[13px] font-bold text-ink-500">{LETTERS[i]}</span>
                        <span className="min-w-0 flex-1">{o}</span>
                        {isMine && <span className="shrink-0 text-[12px] font-semibold text-ink-700">我的答案</span>}
                        {isCorrect && <Check size={18} strokeWidth={3} className="shrink-0 text-leaf-600" aria-label="正確答案" />}
                      </li>
                    );
                  })}
                </ul>
                {!known && (
                  <p className="flex items-center gap-1.5 text-[13px] text-ink-500">
                    <Clock size={14} aria-hidden />
                    {mine ? "正確答案整理中，稍後就看得到" : "作答後才看得到正確答案"}
                  </p>
                )}
              </Card>
            </li>
          );
        }
        const others = all.filter((a) => a.userId !== me);
        return (
          <li key={q.id}>
            <Card className="space-y-3">
              <div className="flex items-start gap-2">
                <span className="text-[13px] font-bold text-ink-500">Q{n + 1}</span>
                <p className="min-w-0 flex-1 text-[16px] leading-snug font-semibold text-ink-900">{q.prompt}</p>
                <MessageCircleHeart size={20} className="shrink-0 text-coral-400" aria-hidden />
              </div>
              {mine ? (
                <AnswerThread s={s} answers={[mine]} me={me} />
              ) : (
                <p className="rounded-xl bg-sand-100 px-3 py-2.5 text-[14px] text-ink-500">這題你沒有寫</p>
              )}
              {showOthers && (
                <div className="border-t border-line pt-3">
                  <p className="mb-2 text-[13px] font-semibold text-ink-500">夥伴怎麼說 · {others.length}</p>
                  <AnswerThread s={s} answers={others} me={me} />
                </div>
              )}
            </Card>
          </li>
        );
      })}
    </ol>
  );
}
