"use client";

import { Check, Images, ListChecks, Lock, MessageSquareText, Plus, Users, type LucideIcon } from "lucide-react";
import { useId, useState } from "react";
import { IconTile } from "@/components/ui/App";
import { Button } from "@/components/ui/Button";
import { Photo } from "@/components/ui/Photo";
import { PhotoPicker } from "@/components/ui/PhotoPicker";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { todayKey } from "@/lib/dates";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ID, JournalEntry, JournalVisibility } from "@/lib/types";
import { JOURNAL_PROMPTS, type JournalPrompt } from "./prompts";
import { PromptChip } from "./TodayPrompt";
import { dayPhotos } from "./timeline";
import { todayTaskSummary, type SummaryItem } from "./todaySummary";

const VISIBILITY_HINT: Record<JournalVisibility, string> = {
  private: "其他成員看不到這則文字",
  room: "成員看得到；任務完成狀態與文字分開",
};

/** 寫／編輯一則日誌。editing 有值時為編輯模式；prompt 有值時預先帶入提示句。 */
export function JournalComposer({
  open,
  onClose,
  roomId,
  editing,
  prompt,
}: {
  open: boolean;
  onClose: () => void;
  roomId: ID;
  editing?: JournalEntry | null;
  prompt?: JournalPrompt | null;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={editing ? "編輯心得" : "今天的心得"}>
      {/* Sheet 關閉時不渲染內容，所以每次打開都是新的表單狀態 */}
      <ComposerForm roomId={roomId} editing={editing ?? null} prompt={prompt ?? null} onDone={onClose} />
    </Sheet>
  );
}

function ComposerForm({
  roomId,
  editing,
  prompt,
  onDone,
}: {
  roomId: ID;
  editing: JournalEntry | null;
  prompt: JournalPrompt | null;
  onDone: () => void;
}) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const [content, setContent] = useState(editing?.content ?? (prompt ? `${prompt.text}\n` : ""));
  const [visibility, setVisibility] = useState<JournalVisibility>(editing?.visibility ?? "private");
  const [photo, setPhoto] = useState<string | null>(editing?.photo ?? null);
  const [added, setAdded] = useState<Set<string>>(() => new Set());
  const fieldId = useId();
  const summary = editing ? [] : todayTaskSummary(state, roomId, state.currentUserId);
  const photos = dayPhotos(state, roomId, state.currentUserId, editing?.entryDate ?? todayKey());

  const append = (text: string) => {
    const next = content.trim() ? `${content.trimEnd()}\n\n${text}` : text;
    setContent(next);
    requestAnimationFrame(() => {
      const el = document.getElementById(fieldId) as HTMLTextAreaElement | null;
      if (!el) return;
      el.focus();
      el.setSelectionRange(next.length, next.length);
    });
  };

  const addSummary = (item: SummaryItem) => {
    if (added.has(item.key)) return;
    append(item.text);
    setAdded(new Set(added).add(item.key));
  };

  const save = () => {
    const res = actions.saveJournal({
      id: editing?.id,
      roomId,
      entryDate: editing?.entryDate ?? todayKey(),
      content,
      visibility,
      photo,
    });
    if (!res.ok) {
      toast(res.error, "error");
      return;
    }
    toast(editing ? "已更新這則心得" : visibility === "room" ? "已分享到房間" : "已留下今天的心得（只有你看得到）", "success");
    onDone();
  };

  return (
    <div className="space-y-4">
      {!editing && (
        <div className="-mx-5 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
          <div className="flex w-max gap-2">
            {JOURNAL_PROMPTS.map((p) => (
              <PromptChip key={p.label} prompt={p} onClick={() => append(`${p.text}\n`)} className="h-10 shadow-none ring-1 ring-line" />
            ))}
          </div>
        </div>
      )}

      {summary.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" aria-label="今天的行動，點一下加到內容">
          <IconTile icon={ListChecks} tone="leaf" size="sm" />
          {summary.map((item) => {
            const done = added.has(item.key);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => addSummary(item)}
                aria-pressed={done}
                className={cn(
                  "inline-flex max-w-full min-h-8 flex-col items-start justify-center rounded-2xl px-3 py-1 text-left text-[12px] font-medium transition-transform active:scale-95",
                  done ? "bg-leaf-100 text-leaf-600" : "bg-white text-ink-700 ring-1 ring-line",
                )}
              >
                <span className="inline-flex max-w-full items-center gap-1">
                  {done ? <Check size={13} strokeWidth={2.6} aria-hidden className="shrink-0" /> : <Plus size={13} strokeWidth={2.6} aria-hidden className="shrink-0" />}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.notes.length > 0 && (
                  <span className={cn("inline-flex max-w-[16rem] items-center gap-1 font-normal", done ? "text-leaf-600" : "text-ink-500")}>
                    <MessageSquareText size={12} aria-hidden className="shrink-0" />
                    <span className="truncate">{item.notes.join("；")}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {photos.length > 0 && (
        <div className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none]" aria-label="今天的行動照片">
          <div className="flex w-max items-center gap-1.5">
            <IconTile icon={Images} tone="sun" size="sm" />
            {photos.map(({ record, task }) => (
              <Photo key={record.id} refValue={record.photo} zoomable={false} alt={record.note || `${task.title}的照片`} className="h-14 w-14 shrink-0 rounded-xl" />
            ))}
          </div>
        </div>
      )}

      <textarea
        id={fieldId}
        rows={6}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="一句也很好"
        aria-label="心得內容"
        className="w-full rounded-2xl bg-white px-4 py-3 text-[15px] leading-relaxed text-ink-900 shadow-[var(--shadow-card)] placeholder:text-ink-300 focus:ring-2 focus:ring-sea-400 focus:outline-none"
      />

      <div className="flex items-center gap-3">
        <PhotoPicker value={photo} onChange={setPhoto} roomId={roomId} userId={state.currentUserId} label="加照片" size="sm" />
        <p className="min-w-0 flex-1 text-[13px] text-ink-500">{photo ? "照片會跟著這則心得一起顯示" : "加一張照片（可不加）"}</p>
      </div>

      <div>
        <div role="radiogroup" aria-label="誰可以看到" className="grid grid-cols-2 gap-2">
          <VisibilityOption icon={Lock} label="只有我" active={visibility === "private"} onClick={() => setVisibility("private")} />
          <VisibilityOption icon={Users} label="房間共享" active={visibility === "room"} onClick={() => setVisibility("room")} />
        </div>
        <p className="mt-2 truncate text-center text-[12px] text-ink-500">{VISIBILITY_HINT[visibility]}</p>
      </div>

      <Button block size="lg" onClick={save} disabled={!content.trim() && !photo} className="h-13 rounded-2xl">
        <Check size={20} />
        {editing ? "儲存修改" : "留下心得"}
      </Button>
    </div>
  );
}

function VisibilityOption({ icon, label, active, onClick }: { icon: LucideIcon; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        "relative flex flex-col items-center gap-1.5 rounded-3xl px-2 py-3.5 transition-transform active:scale-[0.97]",
        active ? "bg-sea-50 ring-2 ring-sea-500" : "bg-white shadow-[var(--shadow-card)]",
      )}
    >
      <IconTile icon={icon} tone="sea" size="lg" solid={active} />
      <span className={cn("text-[14px] font-semibold", active ? "text-sea-700" : "text-ink-700")}>{label}</span>
      {active && (
        <span className="absolute top-2.5 right-2.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-sea-500 text-white" aria-hidden>
          <Check size={13} strokeWidth={3} />
        </span>
      )}
    </button>
  );
}
