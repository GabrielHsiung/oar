"use client";

import { CalendarCheck, Check, Lock, Pencil, PartyPopper, Plus, Trash2, Users, X } from "lucide-react";
import { useState } from "react";
import { Pill } from "@/components/ui/App";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatDateShort, todayKey } from "@/lib/dates";
import { isAdmin, isDailyChecklist, itemDoneOn, taskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ChecklistItem, DateKey, Room, Task } from "@/lib/types";
import { useCelebrateArm } from "./celebration";
import { ConfirmSheet } from "./ConfirmSheet";
import { RoundButton, TaskCard } from "./TaskCard";

/**
 * D-4 Checklist：勾選、新增、改名、刪除。
 * 計入共同船隻的任務新增的是共同里程碑（shared），其他是個人項目。
 * v5 每日清單（isDaily）：跟著日期列，每天重新打勾；勾完所有小項目＝那天完成。
 */
export function ChecklistTask({ room, task, readOnly, date = todayKey() }: { room: Room; task: Task; readOnly: boolean; date?: DateKey }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const arm = useCelebrateArm();
  const me = state.currentUserId;
  const daily = isDailyChecklist(state, task);
  const p = taskDayProgress(state, task, me, daily ? date : todayKey());
  const items = p.checklist?.items ?? [];
  const personal = task.ownerId !== null;
  /** 每日清單：房主加的項目大家都有；一般清單：計入船的是共同里程碑 */
  const shared = daily ? !personal && isAdmin(state, room.id, me) : task.countsTowardRoom;
  const isDone = (item: ChecklistItem) => (daily ? itemDoneOn(state, item, me, date) : item.isCompleted);
  const dayWord = date === todayKey() ? "今天" : formatDateShort(date);
  const completed = p.checklist?.completed ?? 0;

  const [editMode, setEditMode] = useState(false);
  const [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null);
  const [deleting, setDeleting] = useState<ChecklistItem | null>(null);
  const [draft, setDraft] = useState("");

  const toggle = (item: ChecklistItem) => {
    const wasDone = isDone(item);
    if (!wasDone) arm();
    const r = daily ? actions.toggleDailyCheck(item.id, date) : actions.toggleChecklistItem(item.id);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    if (wasDone) {
      toast(`「${item.title}」改回未完成`, "info");
      return;
    }
    const allDone = p.checklist && p.checklist.completed + 1 === p.checklist.total;
    toast(allDone ? (daily ? `${dayWord}的清單全部勾完了！` : `完成「${item.title}」，全部完成了！`) : `完成「${item.title}」`, "success");
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const r = actions.addChecklistItem(task.id, draft, shared, daily || undefined);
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
    <TaskCard
      room={room}
      task={task}
      value={p.value}
      target={p.target}
      ratio={p.ratio}
      done={p.done}
      readOnly={readOnly}
      subtitle={
        daily ? (
          <span className={cn("font-semibold", p.done ? "text-leaf-600" : "text-ink-500")}>
            <span className="tabular">
              {completed}/{items.length}
            </span>{" "}
            {dayWord}
            {p.done ? "・完成了" : "・勾完＝完成"}
          </span>
        ) : undefined
      }
    >
      {daily && p.done && (
        <div className="mb-2 flex items-center gap-2.5 rounded-2xl bg-leaf-50 px-3.5 py-2.5 text-leaf-600 motion-safe:animate-[oar-check-pop_420ms_ease-out]">
          <PartyPopper size={20} aria-hidden className="shrink-0" />
          <p className="text-[14px] font-semibold">{dayWord}的清單都勾完了，{dayWord === "今天" ? "今天" : "這天"}完成！</p>
        </div>
      )}
      <div className="-mt-1 mb-1 flex min-h-12 items-center justify-between">
        {daily ? (
          <Pill icon={CalendarCheck} tone="leaf">
            每日清單・每天重新打勾
          </Pill>
        ) : personal ? (
          <span />
        ) : shared ? (
          <Pill icon={Users} tone="sea">
            共同
          </Pill>
        ) : (
          <Pill icon={Lock} tone="sand">
            私人
          </Pill>
        )}
        {!readOnly && items.length > 0 && (
          <RoundButton
            icon={editMode ? Check : Pencil}
            label={editMode ? "完成編輯" : "編輯項目"}
            variant={editMode ? "sea" : "ghost"}
            iconSize={18}
            aria-pressed={editMode}
            onClick={() => {
              setEditMode((v) => !v);
              setRenaming(null);
            }}
          />
        )}
      </div>

      {items.length > 0 && (
        <ul className="divide-y divide-line">
          {items.map((item) => {
            const isRenaming = renaming?.id === item.id;
            return (
              <li key={item.id} className="flex min-h-14 items-center gap-2">
                {isRenaming ? (
                  <>
                    <input
                      aria-label="項目名稱"
                      autoFocus
                      value={renaming.title}
                      onChange={(e) => setRenaming({ id: item.id, title: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveRename();
                        if (e.key === "Escape") setRenaming(null);
                      }}
                      className="my-1.5 h-11 min-w-0 flex-1 rounded-full bg-sand-100 px-4 text-[15px] text-ink-900 focus:outline-none focus:ring-2 focus:ring-sea-400"
                    />
                    <RoundButton icon={Check} label="儲存名稱" variant="leaf" onClick={saveRename} />
                    <RoundButton icon={X} label="取消" variant="soft" onClick={() => setRenaming(null)} />
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={isDone(item)}
                      disabled={readOnly || editMode}
                      onClick={() => toggle(item)}
                      className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 text-left transition-transform active:scale-[0.98] disabled:cursor-default disabled:active:scale-100"
                    >
                      <span
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors",
                          isDone(item) ? "bg-leaf-500 text-white" : "bg-white ring-2 ring-ink-300 ring-inset",
                        )}
                        aria-hidden
                      >
                        {isDone(item) && <Check size={18} strokeWidth={3} className="motion-safe:animate-[oar-check-pop_320ms_ease-out]" />}
                      </span>
                      <span className={cn("min-w-0 text-[15px] break-words", isDone(item) ? "text-ink-500 line-through" : "text-ink-900")}>
                        {item.title}
                      </span>
                    </button>
                    {editMode && !readOnly && (
                      <>
                        <RoundButton icon={Pencil} label="改名" variant="ghost" iconSize={18} onClick={() => setRenaming({ id: item.id, title: item.title })} />
                        <RoundButton icon={Trash2} label="刪除" variant="ghost" iconSize={18} onClick={() => setDeleting(item)} />
                      </>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {readOnly && items.length === 0 && <p className="text-[13px] text-ink-500">沒有項目</p>}

      {!readOnly && (
        <form onSubmit={add} className={cn("flex min-h-14 items-center gap-3", items.length > 0 && "border-t border-line")}>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sea-50 text-sea-600" aria-hidden>
            <Plus size={18} strokeWidth={2.4} />
          </span>
          <input
            aria-label={shared ? "新增共同項目" : "新增項目"}
            placeholder={shared ? "新增共同項目" : "新增項目"}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="h-12 min-w-0 flex-1 bg-transparent text-[15px] text-ink-900 placeholder:text-ink-300 focus:outline-none"
          />
          {draft.trim() && <RoundButton icon={Check} type="submit" label="新增" variant="sea" />}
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
    </TaskCard>
  );
}
