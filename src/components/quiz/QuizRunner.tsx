"use client";

import { ArrowLeft, ArrowRight, Send } from "lucide-react";
import { useState } from "react";
import { Card } from "@/components/ui/App";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { cn } from "@/lib/cn";
import type { ID, QuizQuestion } from "@/lib/types";

export interface DraftAnswer {
  questionId: ID;
  choice?: number | null;
  text?: string;
}

const LETTERS = ["A", "B", "C", "D", "E", "F"];

/** 一題一頁的作答流程；最後一題按「交出」 */
export function QuizRunner({ questions, submitting, onSubmit }: { questions: QuizQuestion[]; submitting: boolean; onSubmit: (answers: DraftAnswer[]) => void }) {
  const [idx, setIdx] = useState(0);
  const [choices, setChoices] = useState<Record<ID, number>>({});
  const [texts, setTexts] = useState<Record<ID, string>>({});
  const q = questions[idx];
  if (!q) return null;
  const last = idx === questions.length - 1;
  const choice = q.kind === "choice";
  const picked = choices[q.id];
  const text = texts[q.id] ?? "";
  const canNext = choice ? picked !== undefined : true;

  const submit = () =>
    onSubmit(
      questions.map((x) => (x.kind === "choice" ? { questionId: x.id, choice: choices[x.id] ?? null } : { questionId: x.id, text: (texts[x.id] ?? "").trim() })),
    );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 px-1">
        <ProgressBar ratio={(idx + 1) / questions.length} tone="sea" className="flex-1" label={`第 ${idx + 1} 題，共 ${questions.length} 題`} />
        <span className="tabular shrink-0 text-[13px] font-semibold text-ink-500">
          {idx + 1} / {questions.length}
        </span>
      </div>

      <Card key={q.id} className="space-y-4">
        <p className="text-[12px] font-semibold text-ink-500">{choice ? "選擇題" : "反思題 · 沒有對錯，想到什麼寫什麼"}</p>
        <h2 className="text-[19px] leading-snug font-bold text-ink-900">{q.prompt}</h2>
        {choice ? (
          <div role="radiogroup" aria-label={q.prompt} className="space-y-2.5">
            {q.options.map((o, i) => {
              const on = picked === i;
              return (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setChoices((c) => ({ ...c, [q.id]: i }))}
                  className={cn(
                    "press flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-[16px] transition-colors",
                    on ? "bg-sea-500 font-semibold text-white shadow-[var(--shadow-card)]" : "bg-sand-100 text-ink-900",
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[14px] font-bold",
                      on ? "bg-white text-sea-600" : "bg-white text-ink-500 ring-1 ring-line",
                    )}
                  >
                    {LETTERS[i]}
                  </span>
                  <span className="min-w-0 flex-1">{o}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <Textarea
            aria-label={q.prompt}
            rows={5}
            maxLength={1000}
            value={text}
            placeholder="寫下你的想法（交出後夥伴看得到）"
            onChange={(e) => setTexts((t) => ({ ...t, [q.id]: e.target.value }))}
          />
        )}
      </Card>

      <div className="flex gap-2.5">
        {idx > 0 && (
          <Button variant="secondary" size="lg" onClick={() => setIdx(idx - 1)} className="w-28">
            <ArrowLeft size={18} />
            上一題
          </Button>
        )}
        {last ? (
          <Button size="lg" variant="success" className="flex-1" onClick={submit} disabled={!canNext || submitting}>
            <Send size={18} />
            交出
          </Button>
        ) : (
          <Button size="lg" className="flex-1" onClick={() => setIdx(idx + 1)} disabled={!canNext}>
            {!choice && !text.trim() ? "先略過" : "下一題"}
            <ArrowRight size={18} />
          </Button>
        )}
      </div>
      {choice && !canNext && <p className="text-center text-[13px] text-ink-500">選一個答案再繼續</p>}
    </div>
  );
}
