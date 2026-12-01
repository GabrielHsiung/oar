"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Page, PageHeader, PrototypeBadge } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";
import { getRoom } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import { InviteResult } from "./InviteCode";
import { STEPS, TEMPLATES, emptyDraft, toCreateInput, validateStep, type DraftErrors, type RoomDraft } from "./room-draft";
import { StepBasics } from "./StepBasics";
import { StepConfirm } from "./StepConfirm";
import { StepGoal } from "./StepGoal";
import { StepMission } from "./StepMission";
import { StepPeriod } from "./StepPeriod";
import { WizardProgress } from "./WizardProgress";

/** 建立房間：五步驟單頁 wizard（PRD §5.1） */
export function CreateRoomWizard() {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<RoomDraft>(emptyDraft);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [createdId, setCreatedId] = useState<string | null>(null);

  const set = (patch: Partial<RoomDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    // 使用者開始修正時，清掉該欄位的錯誤
    setErrors((e) => {
      const next = { ...e };
      for (const k of Object.keys(patch)) delete next[k];
      if ("dayPreset" in patch || "customDays" in patch) delete next.days;
      if ("timeInput" in patch) delete next.goalTarget;
      if ("extras" in patch) for (const k of Object.keys(next)) if (k.startsWith("extra-")) delete next[k];
      return next;
    });
  };

  const go = (n: number) => {
    setStep(n);
    setErrors({});
    window.scrollTo(0, 0);
  };

  const applyTemplate = (id: string) => {
    const t = TEMPLATES.find((x) => x.id === id);
    if (!t) return;
    setDraft((d) => ({ ...t.apply(), startDate: d.startDate }));
    setErrors({});
    toast(`已帶入「${t.label}」，後面的步驟都填好了`, "info");
  };

  const next = () => {
    const e = validateStep(step, draft);
    if (Object.keys(e).length) {
      setErrors(e);
      return;
    }
    go(step + 1);
  };

  const create = () => {
    // 送出前再把每一步驗證一次
    for (let i = 0; i < STEPS.length - 1; i++) {
      const e = validateStep(i, draft);
      if (Object.keys(e).length) {
        go(i);
        setErrors(e);
        toast(`「${STEPS[i]}」還有欄位需要補上`, "error");
        return;
      }
    }
    const res = actions.createRoom(toCreateInput(draft));
    if (!res.ok) {
      toast(res.error, "error");
      return;
    }
    setCreatedId(res.roomId ?? null);
    window.scrollTo(0, 0);
  };

  const created = createdId ? getRoom(state, createdId) : undefined;
  if (created) {
    return (
      <Page>
        <InviteResult roomName={created.name} code={created.inviteCode} roomId={created.id} />
      </Page>
    );
  }

  const last = step === STEPS.length - 1;
  const props = { draft, set, errors };

  return (
    <>
      <Page className="pb-32">
        <PageHeader title="建立房間" backHref="/rooms" right={<PrototypeBadge />} />
        <WizardProgress step={step} steps={STEPS} />
        {step === 0 && <StepBasics {...props} onTemplate={applyTemplate} />}
        {step === 1 && <StepMission {...props} />}
        {step === 2 && <StepPeriod {...props} />}
        {step === 3 && <StepGoal {...props} />}
        {step === 4 && <StepConfirm draft={draft} onEdit={go} />}
      </Page>

      <div className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-line bg-sand-50">
        <div className="mx-auto flex w-full max-w-lg gap-3 px-5 pt-3">
          <Button variant="secondary" className="flex-1" disabled={step === 0} onClick={() => go(step - 1)}>
            <ChevronLeft size={18} aria-hidden />
            上一步
          </Button>
          {last ? (
            <Button className="flex-[2]" onClick={create}>
              建立房間
            </Button>
          ) : (
            <Button className="flex-[2]" onClick={next}>
              下一步
              <ChevronRight size={18} aria-hidden />
            </Button>
          )}
        </div>
      </div>
    </>
  );
}
