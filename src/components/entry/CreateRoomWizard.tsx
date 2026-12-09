"use client";

import { ChevronLeft, ChevronRight, Sailboat } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { RoomLimitSheet } from "@/components/plus/RoomLimitSheet";
import { usePlan } from "@/components/plus/usePlan";
import { AppBar } from "@/components/ui/App";
import { Page, PrototypeBadge } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";
import { getRoom } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import { InviteResult } from "./InviteCode";
import { STEPS, TEMPLATES, applyTemplate as fromTemplate, emptyDraft, toCreateInput, validateStep, type DraftErrors, type RoomDraft } from "./room-draft";
import { StepBasics } from "./StepBasics";
import { StepConfirm } from "./StepConfirm";
import { StepGoal } from "./StepGoal";
import { StepMission } from "./StepMission";
import { StepPeriod } from "./StepPeriod";
import { BigButton, BottomBar } from "./ui";
import { WizardProgress } from "./WizardProgress";

/** 建立房間：五步驟單頁 wizard（PRD §5.1） */
export function CreateRoomWizard() {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<RoomDraft>(emptyDraft);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [createdId, setCreatedId] = useState<string | null>(null);
  const router = useRouter();
  const { rooms, limits } = usePlan();
  // 同時進行的旅程已滿：一進來就說明（不要等填完五步才擋）
  const blocked = !rooms.ok && !createdId;

  const set = (patch: Partial<RoomDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    // 使用者開始修正時，清掉該欄位的錯誤
    setErrors((e) => {
      const next = { ...e };
      for (const k of Object.keys(patch)) delete next[k];
      if ("startDate" in patch || "endMode" in patch) delete next.endDate;
      if ("goalMode" in patch) {
        delete next.goalTarget;
        delete next.goalType;
      }
      if ("goalType" in patch) delete next.milestones;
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
    setDraft((d) => {
      const next = fromTemplate(t, d.startDate);
      // 保留已選的主題；範本人數超過方案上限時降到上限
      return { ...next, theme: d.theme ?? null, memberLimit: String(Math.min(Number(next.memberLimit), limits.maxMembers)) };
    });
    setErrors({});
    toast(`已帶入「${t.label}」，後面的步驟都填好了`, "info");
  };

  /** 每一步的驗證＋方案限制（人數上限） */
  const check = (i: number): DraftErrors => {
    const e = validateStep(i, draft);
    if (i === 0 && !e.memberLimit && Number(draft.memberLimit) > limits.maxMembers) e.memberLimit = `免費版房間最多 ${limits.maxMembers} 人。`;
    return e;
  };

  const next = () => {
    const e = check(step);
    if (Object.keys(e).length) {
      setErrors(e);
      return;
    }
    go(step + 1);
  };

  const create = () => {
    // 送出前再把每一步驗證一次
    for (let i = 0; i < STEPS.length - 1; i++) {
      const e = check(i);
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
      <Page className="pb-12">
        <InviteResult room={created} />
      </Page>
    );
  }

  const last = step === STEPS.length - 1;
  const props = { draft, set, errors };

  return (
    <>
      <Page className="pb-36">
        <AppBar
          title={STEPS[step]}
          subtitle={
            <span className="inline-flex items-center gap-1.5">
              建立房間・{step + 1}/{STEPS.length}
              <PrototypeBadge />
            </span>
          }
          backHref="/rooms"
        />
        <WizardProgress step={step} steps={STEPS} />
        {step === 0 && <StepBasics {...props} onTemplate={applyTemplate} />}
        {step === 1 && <StepMission {...props} />}
        {step === 2 && <StepPeriod {...props} />}
        {step === 3 && <StepGoal {...props} />}
        {step === 4 && <StepConfirm draft={draft} onEdit={go} />}
      </Page>
      <RoomLimitSheet open={blocked} onClose={() => router.push("/rooms")} />

      <BottomBar>
        <BigButton variant="soft" icon={ChevronLeft} aria-label="上一步" title="上一步" square disabled={step === 0} onClick={() => go(step - 1)} />
        {last ? (
          <BigButton variant="leaf" icon={Sailboat} className="flex-1" onClick={create}>
            建立房間
          </BigButton>
        ) : (
          <BigButton trailingIcon={ChevronRight} className="flex-1" onClick={next}>
            下一步
          </BigButton>
        )}
      </BottomBar>
    </>
  );
}
