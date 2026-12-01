"use client";

import { Info } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Textarea } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { usePrototype } from "@/lib/store/prototype-store";
import type { MissionField, Room } from "@/lib/types";
import { MISSION_FIELDS } from "./labels";

type Draft = Record<MissionField, string>;

const HINTS: Record<MissionField, string> = {
  mission: "一句話說清楚，例如「30 天一起讀完馬太福音」。",
  motivation: "累的時候回來看，會想起為什麼出發。",
  hopedChange: "不是數字，是自己身上的改變。",
  expectedOutcome: "一行寫一項。",
};

function EditForm({ room, onDone }: { room: Room; onDone: () => void }) {
  const { actions } = usePrototype();
  const toast = useToast();
  const [draft, setDraft] = useState<Draft>({
    mission: room.mission,
    motivation: room.motivation,
    hopedChange: room.hopedChange,
    expectedOutcome: room.expectedOutcome,
  });
  const [error, setError] = useState<Partial<Record<MissionField, string>>>({});

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Partial<Record<MissionField, string>> = {};
    if (!draft.mission.trim()) errs.mission = "共同目標不能空白。";
    if (!draft.motivation.trim()) errs.motivation = "出發初衷不能空白。";
    setError(errs);
    if (Object.keys(errs).length) return;
    const changed = MISSION_FIELDS.some(({ field }) => draft[field].trim() !== room[field]);
    if (!changed) {
      onDone();
      return;
    }
    const r = actions.updateMission(room.id, draft);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    toast("已更新共同使命，修改紀錄夥伴都看得到", "success");
    onDone();
  };

  return (
    <form onSubmit={save} className="space-y-4">
      <p className="flex gap-2 rounded-xl bg-sun-100 px-3 py-2.5 text-[13px] leading-relaxed text-ink-700">
        <Info size={18} className="mt-px shrink-0" />
        修改會留下紀錄，夥伴都看得到原本和修改後的內容。
      </p>
      {MISSION_FIELDS.map(({ field, label }) => (
        <Field key={field} label={label} hint={HINTS[field]} error={error[field]} htmlFor={`mission-${field}`}>
          <Textarea
            id={`mission-${field}`}
            rows={field === "mission" ? 2 : 3}
            value={draft[field]}
            onChange={(e) => setDraft((d) => ({ ...d, [field]: e.target.value }))}
          />
        </Field>
      ))}
      <div className="flex gap-2 pt-1">
        <Button variant="secondary" className="flex-1" onClick={onDone}>
          取消
        </Button>
        <Button type="submit" className="flex-1">
          儲存修改
        </Button>
      </div>
    </form>
  );
}

/** 管理員編輯共同使命（C-3） */
export function MissionEditSheet({ room, open, onClose }: { room: Room; open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="編輯共同使命">
      {/* 每次打開都從目前內容重新開始 */}
      {open && <EditForm room={room} onDone={onClose} />}
    </Sheet>
  );
}
