"use client";

import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { taskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ChecklistItem, Room, Task } from "@/lib/types";
import { ConfirmSheet } from "./ConfirmSheet";
import { TaskBlock } from "./TaskBlock";

/**
 * D-4 Checklist：勾選、新增、改名、刪除。
 * 計入共同船隻的任務新增的是共同里程碑（shared），其他是個人項目。
 */
export function ChecklistTask({ task, readOnly }: { room: Room; task: Task; readOnly: boolean }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const p = taskDayProgress(state, task, state.currentUserId);
  const items = p.checklist?.items ?? [];
  const shared = task.countsTowardRoom;

  const [editMode, setEditMode] = useState(false);
  const [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null);
  const [deleting, setDeleting] = useState<ChecklistItem | null>(null);
  const [draft, setDraft] = useState("");

  const toggle = (item: ChecklistItem) => {
    const r = actions.toggleChecklistItem(item.id);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    if (item.isCompleted) {
      toast(`「${item.title}」改回未完成`, "info");
      return;
    }
    const allDone = p.checklist && p.checklist.completed + 1 === p.checklist.total;
    toast(allDone ? `完成「${item.title}」，全部完成了！` : `完成「${item.title}」`, "success");
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const r = actions.addChecklistItem(task.id, draft, shared);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    toast(shared ? "已新增共同項目" : "已新增項目", "success");
    setDraft("");
  };

  const saveRename = () => {
    if (!renaming) return;
    const r = actions.renameChecklistItem(renaming.id, renaming.title);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    setRenaming(null);
  };

  return (
    <TaskBlock task={task} value={p.value} target={p.target} ratio={p.ratio} done={p.done}>
      <div className="mb-1 flex items-center justify-between">
        <p className="text-[13px] text-ink-500">{shared ? "共同項目：大家都看得到，誰完成都算。" : "只有你看得到的個人項目。"}</p>
        {!readOnly && items.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setEditMode((v) => !v);
              setRenaming(null);
            }}
            className="shrink-0 text-[13px] font-medium text-sea-600 hover:underline"
          >
            {editMode ? "完成編輯" : "編輯"}
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="py-2 text-[13px] text-ink-500">還沒有項目{readOnly ? "。" : "，在下面新增第一個吧。"}</p>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((item) => {
            const isRenaming = renaming?.id === item.id;
            return (
              <li key={item.id} className="flex min-h-12 items-center gap-2">
                {isRenaming ? (
                  <>
                    <Input
                      aria-label="項目名稱"
                      autoFocus
                      value={renaming.title}
                      onChange={(e) => setRenaming({ id: item.id, title: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveRename();
                        if (e.key === "Escape") setRenaming(null);
                      }}
                      className="my-1.5 flex-1"
                    />
                    <IconButton label="儲存名稱" onClick={saveRename} className="text-leaf-600">
                      <Check size={20} />
                    </IconButton>
                    <IconButton label="取消" onClick={() => setRenaming(null)}>
                      <X size={20} />
                    </IconButton>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={item.isCompleted}
                      disabled={readOnly}
                      onClick={() => toggle(item)}
                      className="flex min-w-0 flex-1 items-center gap-3 py-2.5 text-left disabled:cursor-default"
                    >
                      <span
                        className={cn(
                          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full ring-2",
                          item.isCompleted ? "bg-leaf-500 text-white ring-leaf-500" : "bg-white ring-ink-300",
                        )}
                        aria-hidden
                      >
                        {item.isCompleted && <Check size={16} strokeWidth={3} />}
                      </span>
                      <span className={cn("min-w-0 text-[15px] break-words", item.isCompleted ? "text-ink-500 line-through" : "text-ink-900")}>
                        {item.title}
                      </span>
                    </button>
                    {editMode && !readOnly && (
                      <>
                        <IconButton label="改名" onClick={() => setRenaming({ id: item.id, title: item.title })}>
                          <Pencil size={18} />
                        </IconButton>
                        <IconButton label="刪除" onClick={() => setDeleting(item)} className="text-ink-500">
                          <Trash2 size={18} />
                        </IconButton>
                      </>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {!readOnly && (
        <form onSubmit={add} className="mt-3 flex gap-2">
          <Input
            aria-label={shared ? "新增共同項目" : "新增項目"}
            placeholder={shared ? "新增共同項目" : "新增項目"}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="flex-1"
          />
          <Button type="submit" variant="secondary" disabled={!draft.trim()}>
            <Plus size={18} />
            新增
          </Button>
        </form>
      )}

      <ConfirmSheet
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="刪除這個項目？"
        body={deleting ? `「${deleting.title}」會被移除${shared ? "，其他成員也看不到了" : ""}。` : undefined}
        confirmLabel="刪除"
        onConfirm={() => {
          if (!deleting) return;
          const r = actions.deleteChecklistItem(deleting.id);
          toast(r.ok ? "已刪除項目" : r.error, r.ok ? "info" : "error");
        }}
      />
    </TaskBlock>
  );
}
