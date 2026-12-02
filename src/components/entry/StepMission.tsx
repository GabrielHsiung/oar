"use client";

import { Compass, Gift, Sprout, Target, type LucideIcon } from "lucide-react";
import { Card, Pill, type Tone } from "@/components/ui/App";
import type { StepProps } from "./StepBasics";
import { CardHead, ErrorText, TextArea } from "./ui";

const QUESTIONS: {
  key: "mission" | "motivation" | "hopedChange" | "expectedOutcome";
  icon: LucideIcon;
  tone: Tone;
  label: string;
  hint: string;
  placeholder: string;
  rows: number;
}[] = [
  {
    key: "mission",
    icon: Target,
    tone: "sea",
    label: "想一起完成什麼？",
    hint: "具體一點，有時間或數量",
    placeholder: "例如：30 天一起讀完馬太福音。",
    rows: 2,
  },
  {
    key: "motivation",
    icon: Compass,
    tone: "sun",
    label: "為什麼出發？",
    hint: "你們的初衷，累了會在房間首頁看到",
    placeholder: "例如：希望透過一起讀經，更認識耶穌，也建立穩定親近神的習慣。",
    rows: 3,
  },
  {
    key: "hopedChange",
    icon: Sprout,
    tone: "leaf",
    label: "希望自己有什麼改變？",
    hint: "想成為的樣子，不是成績",
    placeholder: "例如：每天早上先安靜讀經，而不是先滑手機。",
    rows: 2,
  },
  {
    key: "expectedOutcome",
    icon: Gift,
    tone: "coral",
    label: "最後留下什麼成果？",
    hint: "一行一項，結束時一起回顧",
    placeholder: "例如：\n完成馬太福音 28 章\n每人留下閱讀心得",
    rows: 3,
  },
];

export function StepMission({ draft, set, errors }: StepProps) {
  return (
    <>
      <p className="px-1 pb-3 text-[13px] text-ink-500">不用完美，之後還能修改</p>
      <div className="space-y-3">
        {QUESTIONS.map((q, i) => {
          const required = i < 2;
          const id = `mission-${q.key}`;
          return (
            <Card key={q.key}>
              <CardHead
                icon={q.icon}
                tone={q.tone}
                title={q.label}
                hint={q.hint}
                htmlFor={id}
                trailing={!required && <Pill>選填</Pill>}
              />
              <TextArea
                id={id}
                rows={q.rows}
                value={draft[q.key]}
                placeholder={q.placeholder}
                aria-required={required}
                invalid={Boolean(errors[q.key])}
                onChange={(e) => set({ [q.key]: e.target.value })}
              />
              <ErrorText>{errors[q.key]}</ErrorText>
            </Card>
          );
        })}
      </div>
    </>
  );
}
