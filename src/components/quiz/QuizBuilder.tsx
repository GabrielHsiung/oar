"use client";

import { ArrowDown, ArrowUp, Check, CircleHelp, ClipboardCheck, PenLine, Plus, Sparkles, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card, IconTile } from "@/components/ui/App";
import { Button, IconButton } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { todayKey } from "@/lib/dates";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ID, QuizQuestionKind } from "@/lib/types";

interface Draft {
  key: number;
  kind: QuizQuestionKind;
  prompt: string;
  options: string[];
  correctIndex: number | null;
}

let seq = 0;
const blank = (kind: QuizQuestionKind, prompt = ""): Draft => ({
  key: ++seq,
  kind,
  prompt,
  options: kind === "choice" ? ["", ""] : [],
  correctIndex: null,
});

/** 送出前整理：去掉空白選項，並把正確答案的位置跟著移動 */
function normalize(q: Draft) {
  if (q.kind === "text") return { kind: q.kind, prompt: q.prompt.trim(), options: [], correctIndex: null };
  const kept = q.options.map((o, i) => ({ o: o.trim(), i })).filter((x) => x.o);
  const correct = kept.findIndex((x) => x.i === q.correctIndex);
  return { kind: q.kind, prompt: q.prompt.trim(), options: kept.map((x) => x.o), correctIndex: correct >= 0 ? correct : null };
}

/** 與 createQuiz 相同的檢查；回傳 { 第幾題, 訊息 } */
function validate(title: string, qs: Draft[]): { index: number | null; message: string } | null {
  const t = title.trim();
  if (!t || t.length > 80) return { index: null, message: "標題要 1–80 個字。" };
  if (!qs.length) return { index: null, message: "至少要一題。" };
  for (const [i, q] of qs.entries()) {
    const n = normalize(q);
    if (!n.prompt) return { index: i, message: `第 ${i + 1} 題還沒寫題目。` };
    if (n.kind === "choice") {
      if (n.options.length < 2) return { index: i, message: `第 ${i + 1} 題至少要兩個選項。` };
      if (n.correctIndex === null) return { index: i, message: `第 ${i + 1} 題請點選正確答案。` };
    }
  }
  return null;
}

/** 出題：標題、說明、截止日、題目清單（選擇題／反思題） */
export function QuizBuilder({ roomId, weekNo }: { roomId: ID; weekNo: number }) {
  const { actions } = usePrototype();
  const toast = useToast();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [closesOn, setClosesOn] = useState("");
  const [questions, setQuestions] = useState<Draft[]>(() => [blank("choice")]);
  // 按過一次「出題」後才顯示錯誤，之後邊改邊更新
  const [showErrors, setShowErrors] = useState(false);
  const error = showErrors ? validate(title, questions) : null;
  const [saving, setSaving] = useState(false);

  const update = (key: number, patch: Partial<Draft>) => setQuestions((qs) => qs.map((q) => (q.key === key ? { ...q, ...patch } : q)));
  const move = (i: number, d: -1 | 1) =>
    setQuestions((qs) => {
      const j = i + d;
      if (j < 0 || j >= qs.length) return qs;
      const next = [...qs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const remove = (key: number) => setQuestions((qs) => qs.filter((q) => q.key !== key));
  const add = (kind: QuizQuestionKind) => setQuestions((qs) => [...qs, blank(kind)]);

  const applyTemplate = () => {
    if (!title.trim()) setTitle(`第 ${weekNo} 週回顧`);
    if (!description.trim()) setDescription("花兩分鐘，回頭看看這一週。");
    setQuestions((qs) => [
      ...qs.filter((q) => q.prompt.trim() || q.options.some((o) => o.trim())),
      blank("text", "這週最有感的一件事是什麼？"),
      blank("text", "下週想調整什麼？"),
    ]);
    toast("已加入兩題反思題", "success");
  };

  const submit = () => {
    const v = validate(title, questions);
    setShowErrors(true);
    if (v) {
      toast(v.message, "error");
      return;
    }
    setSaving(true);
    const r = actions.createQuiz({
      roomId,
      title: title.trim(),
      description: description.trim(),
      closesOn: closesOn || null,
      questions: questions.map(normalize),
    });
    if (!r.ok) {
      setSaving(false);
      toast(r.error, "error");
      return;
    }
    toast("出好了！夥伴會收到通知", "success");
    router.replace(r.quizId ? `/r/${roomId}/quiz/${r.quizId}` : `/r/${roomId}/review`);
  };

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <Field label="標題" htmlFor="quiz-title" error={error?.index === null && !title.trim() ? error.message : undefined}>
          <Input id="quiz-title" value={title} maxLength={80} placeholder="例如：第二週回顧" onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="說明（選填）" htmlFor="quiz-desc">
          <Textarea id="quiz-desc" value={description} maxLength={500} rows={2} placeholder="想一起回顧什麼？" onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <Field label="截止日（選填）" htmlFor="quiz-close" hint="過了這天就不能再作答；不設就一直開著。">
          <div className="flex items-center gap-2">
            <Input id="quiz-close" type="date" min={todayKey()} value={closesOn} onChange={(e) => setClosesOn(e.target.value)} className="flex-1" />
            {closesOn && (
              <IconButton label="清除截止日" onClick={() => setClosesOn("")}>
                <X size={18} />
              </IconButton>
            )}
          </div>
        </Field>
      </Card>

      <button
        type="button"
        onClick={applyTemplate}
        className="press flex w-full items-center gap-3 rounded-3xl bg-coral-100 p-4 text-left"
      >
        <IconTile icon={Sparkles} tone="coral" solid />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-ink-900">用本週回顧產生</span>
          <span className="block text-[13px] text-ink-700">加入兩題反思題：最有感的事、下週想調整的地方</span>
        </span>
      </button>

      <ol className="space-y-3">
        {questions.map((q, i) => (
          <li key={q.key}>
            <QuestionEditor
              q={q}
              index={i}
              count={questions.length}
              invalid={error?.index === i}
              onChange={(patch) => update(q.key, patch)}
              onMove={(d) => move(i, d)}
              onRemove={() => remove(q.key)}
            />
          </li>
        ))}
      </ol>

      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" onClick={() => add("choice")} className="press flex flex-col items-center gap-1.5 rounded-3xl bg-white py-4 shadow-[var(--shadow-card)]">
          <IconTile icon={ClipboardCheck} tone="sea" />
          <span className="text-[14px] font-semibold text-ink-900">＋ 選擇題</span>
        </button>
        <button type="button" onClick={() => add("text")} className="press flex flex-col items-center gap-1.5 rounded-3xl bg-white py-4 shadow-[var(--shadow-card)]">
          <IconTile icon={PenLine} tone="coral" />
          <span className="text-[14px] font-semibold text-ink-900">＋ 反思題</span>
        </button>
      </div>

      {error && (
        <p role="alert" className="flex items-center gap-1.5 px-1 text-[14px] text-coral-700">
          <CircleHelp size={16} aria-hidden />
          {error.message}
        </p>
      )}

      <Button block size="lg" onClick={submit} disabled={saving}>
        <Check size={20} />
        出題（{questions.length} 題）
      </Button>
    </div>
  );
}

function QuestionEditor({
  q,
  index,
  count,
  invalid,
  onChange,
  onMove,
  onRemove,
}: {
  q: Draft;
  index: number;
  count: number;
  invalid: boolean;
  onChange: (patch: Partial<Draft>) => void;
  onMove: (d: -1 | 1) => void;
  onRemove: () => void;
}) {
  const choice = q.kind === "choice";
  const setOption = (i: number, v: string) => onChange({ options: q.options.map((o, j) => (j === i ? v : o)) });
  const removeOption = (i: number) =>
    onChange({
      options: q.options.filter((_, j) => j !== i),
      correctIndex: q.correctIndex === null || q.correctIndex === i ? null : q.correctIndex > i ? q.correctIndex - 1 : q.correctIndex,
    });

  return (
    <Card animate={false} className={cn("space-y-3", invalid && "ring-2 ring-coral-400")}>
      <div className="flex items-center gap-2">
        <IconTile icon={choice ? ClipboardCheck : PenLine} tone={choice ? "sea" : "coral"} size="sm" />
        <span className="flex-1 text-[14px] font-semibold text-ink-700">
          第 {index + 1} 題 · {choice ? "選擇題" : "反思題"}
        </span>
        <IconButton label="往上移" disabled={index === 0} onClick={() => onMove(-1)} className="disabled:opacity-30">
          <ArrowUp size={18} />
        </IconButton>
        <IconButton label="往下移" disabled={index === count - 1} onClick={() => onMove(1)} className="disabled:opacity-30">
          <ArrowDown size={18} />
        </IconButton>
        <IconButton label="刪除這題" onClick={onRemove} className="text-coral-700">
          <Trash2 size={18} />
        </IconButton>
      </div>

      <Textarea
        aria-label={`第 ${index + 1} 題題目`}
        value={q.prompt}
        rows={2}
        maxLength={300}
        placeholder={choice ? "題目，例如：彼得為什麼往下沉？" : "想問大家什麼？例如：這週最有感的一句話？"}
        onChange={(e) => onChange({ prompt: e.target.value })}
      />

      {choice ? (
        <div className="space-y-2">
          <p className="text-[13px] text-ink-500">點左邊圓圈標出正確答案</p>
          {q.options.map((o, i) => {
            const correct = q.correctIndex === i;
            return (
              <div key={i} className="flex items-center gap-2">
                <button
                  type="button"
                  role="radio"
                  aria-checked={correct}
                  aria-label={`選項 ${i + 1} 設為正確答案`}
                  onClick={() => onChange({ correctIndex: i })}
                  className={cn(
                    "press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full",
                    correct ? "bg-leaf-500 text-white" : "bg-sand-100 text-ink-300 ring-1 ring-line",
                  )}
                >
                  <Check size={20} strokeWidth={3} />
                </button>
                <Input
                  aria-label={`選項 ${i + 1}`}
                  value={o}
                  maxLength={120}
                  placeholder={`選項 ${i + 1}`}
                  onChange={(e) => setOption(i, e.target.value)}
                  className={cn("flex-1", correct && "ring-2 ring-leaf-300")}
                />
                {q.options.length > 2 && (
                  <IconButton label={`刪除選項 ${i + 1}`} onClick={() => removeOption(i)}>
                    <X size={18} />
                  </IconButton>
                )}
              </div>
            );
          })}
          {q.options.length < 6 && (
            <Button variant="ghost" size="sm" onClick={() => onChange({ options: [...q.options, ""] })}>
              <Plus size={16} />
              加一個選項
            </Button>
          )}
        </div>
      ) : (
        <p className="text-[13px] text-ink-500">大家自由寫一段話，沒有對錯；交出後彼此看得到。</p>
      )}
    </Card>
  );
}
