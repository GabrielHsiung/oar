"use client";

import { Check, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { Card, Pill, SectionTitle } from "@/components/ui/App";
import { ProfileAvatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Sheet } from "@/components/ui/Sheet";
import { cn } from "@/lib/cn";
import { answersFor, quizResults } from "@/lib/selectors";
import type { ID, PrototypeState, Quiz, QuizQuestion } from "@/lib/types";
import { AnswerThread } from "./QuizResult";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

/** 房主看結果：誰交了、每題選項分布、反思題大家寫什麼；可以刪除 */
export function QuizAdmin({
  s,
  quiz,
  questions,
  me,
  onDelete,
}: {
  s: PrototypeState;
  quiz: Quiz;
  questions: QuizQuestion[];
  me: ID;
  onDelete: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const results = quizResults(s, quiz.id);
  const done = results.filter((r) => r.score.submitted).length;

  return (
    <div>
      <Card className="space-y-3">
        <div className="flex items-center gap-2">
          <Users size={20} className="text-sea-500" aria-hidden />
          <p className="flex-1 text-[16px] font-bold text-ink-900">
            {done} / {results.length} 位夥伴已作答
          </p>
        </div>
        <ProgressBar ratio={results.length ? done / results.length : 0} label="作答比例" />
        <ul className="space-y-2.5 pt-1">
          {results.map(({ member, score }) => (
            <li key={member.userId} className="flex items-center gap-3">
              <ProfileAvatar profile={member.profile} size="sm" />
              <span className="min-w-0 flex-1 truncate text-[15px] text-ink-900">
                {member.profile.displayName}
                {member.userId === me && <span className="text-[12px] text-ink-500">（我）</span>}
              </span>
              {score.submitted ? (
                <Pill tone="leaf" icon={Check}>
                  {score.choiceTotal > 0 ? `${score.correct}/${score.choiceTotal} 對` : "已交出"}
                </Pill>
              ) : (
                <Pill tone="sand">還沒作答</Pill>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <SectionTitle>每題結果</SectionTitle>
      <ol className="space-y-3">
        {questions.map((q, n) => {
          const answers = answersFor(s, q.id);
          if (q.kind === "text") {
            return (
              <li key={q.id}>
                <Card className="space-y-3">
                  <p className="text-[16px] leading-snug font-semibold text-ink-900">
                    <span className="mr-1.5 text-[13px] font-bold text-ink-500">Q{n + 1}</span>
                    {q.prompt}
                  </p>
                  <AnswerThread s={s} answers={answers} me={me} />
                </Card>
              </li>
            );
          }
          const counts = q.options.map((_, i) => answers.filter((a) => a.choice === i).length);
          const total = Math.max(1, answers.length);
          return (
            <li key={q.id}>
              <Card className="space-y-3">
                <p className="text-[16px] leading-snug font-semibold text-ink-900">
                  <span className="mr-1.5 text-[13px] font-bold text-ink-500">Q{n + 1}</span>
                  {q.prompt}
                </p>
                <ul className="space-y-2.5">
                  {q.options.map((o, i) => {
                    const correct = q.correctIndex === i;
                    return (
                      <li key={i}>
                        <div className="flex items-center gap-2 text-[14px]">
                          <span className="w-4 text-[13px] font-bold text-ink-500">{LETTERS[i]}</span>
                          <span className={cn("min-w-0 flex-1 truncate", correct ? "font-semibold text-leaf-600" : "text-ink-700")}>{o}</span>
                          {correct && <Check size={16} strokeWidth={3} className="text-leaf-600" aria-label="正確答案" />}
                          <span className="tabular w-10 text-right text-[13px] text-ink-500">{counts[i]} 人</span>
                        </div>
                        <ProgressBar ratio={counts[i] / total} tone={correct ? "leaf" : "sand"} size="sm" className="mt-1 ml-6 w-auto" label={`${o}：${counts[i]} 人`} />
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </li>
          );
        })}
      </ol>

      <Button block variant="danger" size="lg" className="mt-6" onClick={() => setConfirm(true)}>
        <Trash2 size={18} />
        刪除這份
      </Button>

      <Sheet open={confirm} onClose={() => setConfirm(false)} title="刪除這份小測驗？">
        <p className="text-[15px] leading-relaxed text-ink-700">「{quiz.title}」和大家的 {results.reduce((a, r) => a + r.score.answered, 0)} 則回答都會一起刪掉，沒辦法復原。</p>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <Button variant="secondary" size="lg" onClick={() => setConfirm(false)}>
            先不要
          </Button>
          <Button size="lg" className="bg-coral-400 text-white hover:bg-coral-700 active:bg-coral-700" onClick={onDelete}>
            <Trash2 size={18} />
            刪除
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
