"use client";

import { Check, Globe, Lock, NotebookPen } from "lucide-react";
import { useState } from "react";
import { PhotoField } from "@/components/tasks/PhotoField";
import { useCelebrateArm } from "@/components/tasks/celebration";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatMinutes } from "@/lib/format";
import { useNow } from "@/lib/hooks/useNow";
import { removePhoto } from "@/lib/photos";
import { getActiveSession, getMyTasks, getTask, sessionElapsedSeconds } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { TaskSession } from "@/lib/types";
import { clearTimerLocal, draftKey, readLocal, writeLocal } from "./local";

interface Draft {
  note: string;
  photo: string | null;
  privateNote: boolean;
  also: string[];
}
const EMPTY: Draft = { note: "", photo: null, privateNote: false, also: [] };

/**
 * 結束計時：「記一下這段」。備註、照片、公開／私人、這段時間也算進其他時間型任務；都可以略過。
 * 打開時計時器繼續跑，按下「存下」那一刻才結算。
 * mode="note"：暫停時按「寫備註」打開，一樣可以直接存下結束。
 * 草稿存在 localStorage（以 session 分開），關掉再打開不會不見。
 */
export function FinishSheet({
  open,
  onClose,
  onFinished,
  mode = "finish",
}: {
  open: boolean;
  onClose: () => void;
  /** 存成紀錄之後（minutes：存下的分鐘數） */
  onFinished?: (minutes: number) => void;
  mode?: "finish" | "note";
}) {
  const { state } = usePrototype();
  const session = getActiveSession(state);
  return (
    <Sheet open={open && Boolean(session)} onClose={onClose} title="記一下這段">
      {session && <FinishForm key={session.id} session={session} mode={mode} onClose={onClose} onFinished={onFinished} />}
    </Sheet>
  );
}

function FinishForm({
  session,
  mode,
  onClose,
  onFinished,
}: {
  session: TaskSession;
  mode: "finish" | "note";
  onClose: () => void;
  onFinished?: (minutes: number) => void;
}) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const arm = useCelebrateArm();
  const now = useNow(1000);
  const key = draftKey(session.id);
  const [draft, setDraftState] = useState<Draft>(() => ({ ...EMPTY, ...(readLocal<Partial<Draft>>(key) ?? {}) }));
  const [busy, setBusy] = useState(false);

  const setDraft = (patch: Partial<Draft>) =>
    setDraftState((d) => {
      const next = { ...d, ...patch };
      writeLocal(key, next);
      return next;
    });

  const task = getTask(state, session.taskId);
  const others = getMyTasks(state, session.roomId).filter((t) => t.trackingType === "time" && t.id !== session.taskId);
  const elapsed = sessionElapsedSeconds(session, now);
  const minutes = Math.round((elapsed / 60) * 10) / 10;
  const tooShort = elapsed < 60;

  const done = (withNote: boolean) => {
    if (busy) return;
    arm();
    const opts = withNote
      ? { note: draft.note.trim(), photo: draft.photo, privateNote: draft.privateNote, alsoTaskIds: draft.also }
      : { alsoTaskIds: draft.also };
    const r = actions.finishTimer(opts);
    if (!withNote && draft.photo) void removePhoto(draft.photo);
    clearTimerLocal(session.id);
    if (!r.ok) {
      toast(r.error, "info");
      if (draft.photo && withNote) void removePhoto(draft.photo);
      onClose();
      return;
    }
    const m = r.minutes ?? minutes;
    const extra = draft.also.length ? `（也算進 ${draft.also.length} 個任務）` : "";
    const hasNote = withNote && (draft.note.trim() || draft.photo);
    toast(
      hasNote && draft.privateNote ? `已記錄 ${formatMinutes(m)}${extra}，心得只有你看得到` : `已記錄 ${formatMinutes(m)}${extra}，船又往前了一點`,
      "success",
    );
    onFinished?.(m);
    onClose();
  };

  const toggleAlso = (id: string) => setDraft({ also: draft.also.includes(id) ? draft.also.filter((x) => x !== id) : [...draft.also, id] });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        done(true);
      }}
      className="space-y-4"
    >
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate text-[15px] font-semibold text-ink-700">{task?.title}</p>
        <p className="tabular shrink-0 text-[28px] leading-none font-bold text-sea-600">
          {formatMinutes(minutes)}
          {session.status === "running" && <span className="ml-1.5 inline-block h-2 w-2 animate-pulse rounded-full bg-sea-500 align-middle" aria-label="計時中" />}
        </p>
      </div>
      {mode === "note" && <p className="-mt-2 text-[13px] text-ink-500">寫好可以直接存下結束，或關掉繼續計時，草稿會留著。</p>}
      {tooShort && <p className="-mt-2 text-[13px] text-coral-700">還不到 1 分鐘，現在結束不會存成紀錄。</p>}

      <div className="flex items-start gap-3">
        <PhotoField
          value={draft.photo}
          onChange={(photo) => {
            if (draft.photo && draft.photo !== photo) void removePhoto(draft.photo);
            setDraft({ photo });
          }}
          onBusyChange={setBusy}
          roomId={session.roomId}
          userId={state.currentUserId}
          size="md"
        />
        <Textarea
          aria-label="備註"
          placeholder="讀到哪、練了什麼、卡在哪…（選填）"
          maxLength={draft.privateNote ? 1000 : 500}
          rows={3}
          value={draft.note}
          onChange={(e) => setDraft({ note: e.target.value })}
          className="min-h-20 flex-1"
        />
      </div>

      <div>
        <Segmented
          label="備註給誰看"
          value={draft.privateNote ? "private" : "public"}
          onChange={(v) => setDraft({ privateNote: v === "private" })}
          options={[
            { value: "public", label: <><Globe size={15} aria-hidden />公開到紀錄</> },
            { value: "private", label: <><Lock size={15} aria-hidden />只給自己</> },
          ]}
        />
        <p className="mt-1.5 text-[13px] text-ink-500">
          {draft.privateNote ? "存成私人心得，只有你在日誌看得到；紀錄只顯示時間。" : "夥伴會在這筆紀錄看到你的備註和照片。"}
        </p>
      </div>

      {others.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-[15px] font-semibold text-ink-700">這段時間也算進</legend>
          <ul className="space-y-2">
            {others.map((t) => {
              const on = draft.also.includes(t.id);
              return (
                <li key={t.id}>
                  <label
                    className={cn(
                      "flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl px-4 py-2.5 ring-1 transition-colors",
                      on ? "bg-sea-50 ring-sea-300" : "bg-white ring-line",
                    )}
                  >
                    <input type="checkbox" className="sr-only" checked={on} onChange={() => toggleAlso(t.id)} />
                    <span
                      aria-hidden
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2",
                        on ? "border-sea-500 bg-sea-500 text-white" : "border-sand-300 bg-white",
                      )}
                    >
                      {on && <Check size={16} strokeWidth={3} />}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[15px] text-ink-900">{t.title}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      )}

      <div className="flex gap-2 pt-1">
        <Button variant="secondary" size="lg" className="shrink-0" onClick={() => done(false)} disabled={busy}>
          略過備註
        </Button>
        <Button type="submit" block size="lg" disabled={busy}>
          <NotebookPen size={20} />
          {busy ? "上傳中" : "存下"}
        </Button>
      </div>
    </form>
  );
}
