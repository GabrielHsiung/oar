"use client";

import { Wand2 } from "lucide-react";
import { COVERS } from "@/components/room/RoomCover";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Section } from "@/components/ui/Layout";
import { cn } from "@/lib/cn";
import type { CoverKey } from "@/lib/types";
import { TEMPLATES, type DraftErrors, type RoomDraft } from "./room-draft";

export interface StepProps {
  draft: RoomDraft;
  set: (patch: Partial<RoomDraft>) => void;
  errors: DraftErrors;
}

export function StepBasics({ draft, set, errors, onTemplate }: StepProps & { onTemplate: (id: string) => void }) {
  return (
    <>
      <Section className="pt-2">
        <p className="mb-2 flex items-center gap-1.5 text-[13px] text-ink-500">
          <Wand2 size={18} className="text-sea-500" aria-hidden />
          從範本開始（會幫你填好後面所有步驟，之後都能改）
        </p>
        <div className="flex flex-wrap gap-2">
          {TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onTemplate(t.id)}
              className="h-9 rounded-full bg-sea-50 px-3.5 text-sm text-sea-700 hover:bg-sea-100 focus-visible:outline-2 focus-visible:outline-sea-500"
            >
              {t.label}
            </button>
          ))}
        </div>
      </Section>

      <Section className="space-y-5">
        <Field label="房間名稱" htmlFor="room-name" error={errors.name}>
          <Input
            id="room-name"
            value={draft.name}
            maxLength={30}
            placeholder="例如：30 天讀經同行"
            onChange={(e) => set({ name: e.target.value })}
          />
        </Field>

        <Field label="簡介（選填）" htmlFor="room-desc" hint="一兩句話，讓朋友知道這是什麼房間。">
          <Textarea
            id="room-desc"
            rows={2}
            value={draft.description}
            placeholder="例如：每天一起讀一點，彼此提醒。"
            onChange={(e) => set({ description: e.target.value })}
          />
        </Field>

        <div className="space-y-1.5">
          <p className="text-sm font-medium text-ink-900" id="cover-label">
            封面
          </p>
          <div role="radiogroup" aria-labelledby="cover-label" className="grid grid-cols-6 gap-2">
            {(Object.keys(COVERS) as CoverKey[]).map((key) => {
              const { Icon, tone, label } = COVERS[key];
              const active = draft.cover === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={label}
                  title={label}
                  onClick={() => set({ cover: key })}
                  className={cn(
                    "flex aspect-square items-center justify-center rounded-2xl focus-visible:outline-2 focus-visible:outline-sea-500",
                    tone,
                    active ? "ring-2 ring-sea-500 ring-offset-2 ring-offset-sand-50" : "opacity-70 hover:opacity-100",
                  )}
                >
                  <Icon size={20} strokeWidth={1.8} aria-hidden />
                </button>
              );
            })}
          </div>
        </div>

        <Field label="人數上限" htmlFor="room-limit" hint="包含你自己，2–50 人。" error={errors.memberLimit}>
          <Input
            id="room-limit"
            type="number"
            inputMode="numeric"
            min={2}
            max={50}
            className="w-28"
            value={draft.memberLimit}
            onChange={(e) => set({ memberLimit: e.target.value })}
          />
        </Field>
      </Section>
    </>
  );
}
