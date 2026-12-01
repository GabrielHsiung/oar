"use client";

import { Lock, Users } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { todayKey } from "@/lib/dates";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ID, JournalEntry, JournalVisibility } from "@/lib/types";
import { todayTaskSummary } from "./todaySummary";

export const JOURNAL_PROMPTS = ["今天完成了什麼？", "今天有什麼新的發現？", "今天遇到什麼困難？", "有什麼想留下來的話？"];

const VISIBILITY_HINT: Record<JournalVisibility, string> = {
  private: "只有你自己看得到，其他成員不會看到這則紀錄。",
  room: "房間成員都看得到，也會出現在房間動態。任務完成狀態本來就會顯示，和這則文字是分開的。",
};

/** 寫／編輯一則日誌。editing 有值時為編輯模式。 */
export function JournalComposer({
  open,
  onClose,
  roomId,
  editing,
}: {
  open: boolean;
  onClose: () => void;
  roomId: ID;
  editing?: JournalEntry | null;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={editing ? "編輯紀錄" : "今天的紀錄"}>
      {/* Sheet 關閉時不渲染內容，所以每次打開都是新的表單狀態 */}
      <ComposerForm roomId={roomId} editing={editing ?? null} onDone={onClose} />
    </Sheet>
  );
}

function ComposerForm({ roomId, editing, onDone }: { roomId: ID; editing: JournalEntry | null; onDone: () => void }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const [content, setContent] = useState(editing?.content ?? "");
  const [visibility, setVisibility] = useState<JournalVisibility>(editing?.visibility ?? "private");
  const fieldId = useId();
  const summary = editing ? [] : todayTaskSummary(state, roomId, state.currentUserId);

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

  const save = () => {
    const res = actions.saveJournal({
      id: editing?.id,
      roomId,
      entryDate: editing?.entryDate ?? todayKey(),
      content,
      visibility,
    });
    if (!res.ok) {
      toast(res.error, "error");
      return;
    }
    toast(editing ? "已更新這則紀錄" : visibility === "room" ? "已分享到房間" : "已留下今天的紀錄（只有你看得到）", "success");
    onDone();
  };

  return (
    <div className="space-y-4">
      {!editing && (
        <div className="flex flex-wrap gap-2">
          {JOURNAL_PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => append(`${p}\n`)}
              className="rounded-full bg-sea-50 px-3 py-1.5 text-[13px] text-sea-700 hover:bg-sea-100"
            >
              {p}
            </button>
          ))}
        </div>
      )}

      {summary.length > 0 && (
        <div className="text-[13px] leading-relaxed text-ink-500">
          <span>今天的行動：{summary.join("・")}</span>
          <button type="button" onClick={() => append(`今天：${summary.join("、")}。`)} className="ml-2 text-sea-600 hover:underline">
            加到內容
          </button>
        </div>
      )}

      <Textarea
        id={fieldId}
        rows={7}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={`${JOURNAL_PROMPTS[0]}想寫多少都可以，一句也很好。`}
        aria-label="日誌內容"
      />

      <div className="space-y-2">
        <Segmented
          label="誰可以看到"
          value={visibility}
          onChange={setVisibility}
          options={[
            { value: "private", label: <><Lock size={18} />只有我（私人）</> },
            { value: "room", label: <><Users size={18} />房間共享</> },
          ]}
        />
        <p className="text-[13px] leading-relaxed text-ink-500">{VISIBILITY_HINT[visibility]}</p>
      </div>

      <Button block onClick={save} disabled={!content.trim()}>
        {editing ? "儲存修改" : "留下紀錄"}
      </Button>
    </div>
  );
}
