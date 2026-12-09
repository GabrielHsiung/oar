"use client";

import { BookOpen, Camera, Check, Code2, Dumbbell, GraduationCap, Image as ImageIcon, Minus, PenLine, Plus, Users, Wand2, type LucideIcon } from "lucide-react";
import { CoverArt } from "@/components/art";
import { MemberLimitLock } from "@/components/plus/PlusLockButton";
import { usePlan } from "@/components/plus/usePlan";
import { ThemePicker } from "@/components/themes/ThemePicker";
import { ActionTile, Card, SectionTitle, type Tone } from "@/components/ui/App";
import { cn } from "@/lib/cn";
import type { CoverKey } from "@/lib/types";
import { COVER_LABELS, TEMPLATES, type DraftErrors, type RoomDraft } from "./room-draft";
import { CardHead, ErrorText, IconInput, TextArea } from "./ui";

export interface StepProps {
  draft: RoomDraft;
  set: (patch: Partial<RoomDraft>) => void;
  errors: DraftErrors;
}

/** 範本對應的圖示 */
const TEMPLATE_ICONS: Record<string, { icon: LucideIcon; tone: Tone }> = {
  bible: { icon: BookOpen, tone: "sun" },
  run: { icon: Dumbbell, tone: "leaf" },
  exam: { icon: GraduationCap, tone: "coral" },
  web: { icon: Code2, tone: "sand" },
};

const MIN_MEMBERS = 2;

export function StepBasics({ draft, set, errors, onTemplate }: StepProps & { onTemplate: (id: string) => void }) {
  const { isPlus, limits } = usePlan();
  const MAX_MEMBERS = limits.maxMembers;
  const limit = Number(draft.memberLimit);
  const bump = (d: number) => {
    const base = Number.isFinite(limit) && limit > 0 ? limit : MIN_MEMBERS;
    set({ memberLimit: String(Math.min(MAX_MEMBERS, Math.max(MIN_MEMBERS, Math.round(base) + d))) });
  };

  return (
    <>
      <SectionTitle>
        <span className="inline-flex items-center gap-1.5">
          <Wand2 size={18} className="text-sea-500" aria-hidden />
          快速範本
        </span>
      </SectionTitle>
      <div className="grid grid-cols-2 gap-3">
        {TEMPLATES.map((t) => {
          const meta = TEMPLATE_ICONS[t.id] ?? { icon: Wand2, tone: "sea" as Tone };
          return <ActionTile key={t.id} icon={meta.icon} tone={meta.tone} label={t.label} onClick={() => onTemplate(t.id)} />;
        })}
      </div>

      <SectionTitle>自己設定</SectionTitle>
      <div className="space-y-3">
        <Card>
          <CardHead icon={PenLine} title="房間名稱" htmlFor="room-name" />
          <IconInput
            id="room-name"
            value={draft.name}
            maxLength={30}
            placeholder="例如：30 天讀經同行"
            invalid={Boolean(errors.name)}
            onChange={(e) => set({ name: e.target.value })}
          />
          <ErrorText>{errors.name}</ErrorText>
          <TextArea
            aria-label="簡介（選填）"
            rows={2}
            className="mt-3"
            value={draft.description}
            placeholder="簡介（選填）：每天一起讀一點，彼此提醒。"
            onChange={(e) => set({ description: e.target.value })}
          />
        </Card>

        <Card>
          <CardHead icon={ImageIcon} title="封面" id="cover-label" />
          <div role="radiogroup" aria-labelledby="cover-label" className="grid grid-cols-2 gap-3">
            {(Object.keys(COVER_LABELS) as CoverKey[]).map((key) => {
              const active = draft.cover === key && !draft.theme;
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => set({ cover: key, theme: null })}
                  className={cn(
                    "relative overflow-hidden rounded-3xl bg-sand-100 text-left transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-sea-500",
                    active ? "ring-[3px] ring-sea-500 ring-offset-2 ring-offset-white" : "",
                  )}
                >
                  <CoverArt cover={key} className="aspect-[4/3] h-auto w-full rounded-none" />
                  <span className="flex h-11 items-center gap-1.5 px-3 text-[14px] font-semibold text-ink-900">{COVER_LABELS[key]}</span>
                  {active && (
                    <span className="absolute top-2 right-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-sea-500 text-white shadow-[var(--shadow-card)]" aria-hidden>
                      <Check size={16} strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-[13px] text-ink-500">
            <Camera size={15} aria-hidden />
            建好後可以換成自己的照片
          </p>
          <div className="mt-5 border-t border-line pt-4">
            <ThemePicker
              value={draft.theme ?? null}
              onChange={(theme) => set({ theme })}
              locked={!limits.premiumThemes}
              plain={<CoverArt cover={draft.cover} className="h-full w-full rounded-none" />}
            />
          </div>
        </Card>

        <Card>
          <CardHead
            icon={Users}
            title="人數上限"
            hint={isPlus ? "含自己，2–50 人" : `含自己，2–${MAX_MEMBERS} 人`}
            htmlFor="room-limit"
            trailing={
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="減少人數"
                  onClick={() => bump(-1)}
                  disabled={limit <= MIN_MEMBERS}
                  className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-sand-100 text-ink-700 transition-transform active:scale-95 disabled:opacity-40"
                >
                  <Minus size={20} aria-hidden />
                </button>
                <input
                  id="room-limit"
                  type="number"
                  inputMode="numeric"
                  min={MIN_MEMBERS}
                  max={MAX_MEMBERS}
                  value={draft.memberLimit}
                  onChange={(e) => set({ memberLimit: e.target.value })}
                  className={cn(
                    "tabular h-12 w-14 rounded-2xl bg-transparent text-center text-xl font-bold text-ink-900 outline-none focus:ring-2 focus:ring-sea-400 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none",
                    errors.memberLimit && "ring-2 ring-coral-400",
                  )}
                />
                {!isPlus && limit >= MAX_MEMBERS ? (
                  <MemberLimitLock max={MAX_MEMBERS} />
                ) : (
                  <button
                    type="button"
                    aria-label="增加人數"
                    onClick={() => bump(1)}
                    disabled={limit >= MAX_MEMBERS}
                    className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-sea-500 text-white transition-transform active:scale-95 disabled:opacity-40"
                  >
                    <Plus size={20} aria-hidden />
                  </button>
                )}
              </div>
            }
          />
          <ErrorText>{errors.memberLimit}</ErrorText>
        </Card>
      </div>
    </>
  );
}
