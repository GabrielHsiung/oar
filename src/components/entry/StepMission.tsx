"use client";

import { Field, Textarea } from "@/components/ui/Field";
import { Section } from "@/components/ui/Layout";
import type { StepProps } from "./StepBasics";

const QUESTIONS = [
  {
    key: "mission",
    label: "我們想一起完成什麼？",
    hint: "具體一點，最好有時間或數量。",
    placeholder: "例如：30 天一起讀完馬太福音。",
    rows: 2,
  },
  {
    key: "motivation",
    label: "為什麼我們想做這件事？",
    hint: "這是你們的初衷。之後累了、想放棄時，會在房間首頁看到這段話。",
    placeholder: "例如：希望透過一起讀經，更認識耶穌，也建立穩定親近神的習慣。",
    rows: 3,
  },
  {
    key: "hopedChange",
    label: "旅程結束時，希望自己有什麼改變？",
    hint: "不是成績，而是你們想成為的樣子。",
    placeholder: "例如：每天早上先安靜讀經，而不是先滑手機。",
    rows: 2,
  },
  {
    key: "expectedOutcome",
    label: "最後希望留下什麼成果？",
    hint: "一行寫一項，旅程結束時會一起回顧。",
    placeholder: "例如：\n完成馬太福音 28 章\n每人留下閱讀心得",
    rows: 3,
  },
] as const;

export function StepMission({ draft, set, errors }: StepProps) {
  return (
    <>
      <p className="pt-2 text-[15px] leading-relaxed text-ink-700">
        出發前，先一起想想為什麼要出發。不用寫得很完美，之後還能修改（會留下修改紀錄）。
      </p>
      <Section className="space-y-6">
        {QUESTIONS.map((q, i) => {
          const required = i < 2;
          return (
            <Field
              key={q.key}
              label={`${i + 1}. ${q.label}${required ? "" : "（選填）"}`}
              hint={q.hint}
              htmlFor={`mission-${q.key}`}
              error={errors[q.key]}
            >
              <Textarea
                id={`mission-${q.key}`}
                rows={q.rows}
                value={draft[q.key]}
                placeholder={q.placeholder}
                aria-required={required}
                onChange={(e) => set({ [q.key]: e.target.value })}
              />
            </Field>
          );
        })}
      </Section>
    </>
  );
}
