"use client";

import { Check, Palette, Quote, UserRound } from "lucide-react";
import { useState } from "react";
import { BigButton, CardHead, ErrorText, IconInput, TextArea } from "@/components/entry/ui";
import { Card } from "@/components/ui/App";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { usePrototype } from "@/lib/store/prototype-store";
import type { AvatarTone, Profile } from "@/lib/types";
import { AvatarEditor } from "./AvatarEditor";

const MAX_NAME = 30;
const MAX_BIO = 80;

const TONES: { tone: AvatarTone; label: string }[] = [
  { tone: "sea", label: "海藍" },
  { tone: "leaf", label: "葉綠" },
  { tone: "sun", label: "暖陽" },
  { tone: "coral", label: "珊瑚" },
  { tone: "sand", label: "沙灘" },
];

const SWATCH: Record<AvatarTone, string> = {
  sea: "bg-sea-400 text-white",
  leaf: "bg-leaf-500 text-white",
  sun: "bg-sun-400 text-white",
  coral: "bg-coral-400 text-white",
  sand: "bg-sand-300 text-ink-900",
};

function Counter({ n, max }: { n: number; max: number }) {
  return <span className={cn("tabular text-[12px]", n > max ? "text-coral-700" : "text-ink-300")}>{`${n}/${max}`}</span>;
}

/** 個人資料：頭像、名字、一句話自我介紹、頭像顏色；有改才可以儲存 */
export function ProfileForm({ profile, onSaved }: { profile: Profile; onSaved?: () => void }) {
  const { actions } = usePrototype();
  const toast = useToast();
  const [name, setName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio);
  const [tone, setTone] = useState<AvatarTone>(profile.avatarTone);

  const trimmedName = name.trim();
  const trimmedBio = bio.trim();
  const nameError = trimmedName.length === 0 ? "名字不能空白" : trimmedName.length > MAX_NAME ? `最多 ${MAX_NAME} 個字` : undefined;
  const bioError = trimmedBio.length > MAX_BIO ? `最多 ${MAX_BIO} 個字` : undefined;
  const dirty = trimmedName !== profile.displayName || trimmedBio !== profile.bio || tone !== profile.avatarTone;
  const canSave = dirty && !nameError && !bioError;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    const r = actions.updateProfile({
      displayName: trimmedName,
      bio: trimmedBio,
      avatarTone: tone,
    });
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    setName(trimmedName);
    setBio(trimmedBio);
    toast("已儲存", "success");
    onSaved?.();
  };

  return (
    <form onSubmit={save} noValidate>
      <div className="pt-2 pb-5">
        <AvatarEditor profile={profile} name={trimmedName} tone={tone} />
      </div>

      <Card>
        <CardHead icon={UserRound} title="名字" htmlFor="me-name" trailing={<Counter n={trimmedName.length} max={MAX_NAME} />} />
        <IconInput
          id="me-name"
          value={name}
          maxLength={MAX_NAME + 10}
          onChange={(e) => setName(e.target.value)}
          autoComplete="nickname"
          enterKeyHint="done"
          invalid={Boolean(nameError)}
        />
        <ErrorText>{nameError}</ErrorText>
      </Card>

      <Card className="mt-3">
        <CardHead icon={Quote} tone="sun" title="一句話介紹" htmlFor="me-bio" trailing={<Counter n={trimmedBio.length} max={MAX_BIO} />} />
        <TextArea
          id="me-bio"
          rows={2}
          value={bio}
          maxLength={MAX_BIO + 10}
          onChange={(e) => setBio(e.target.value)}
          placeholder="例如：一步一步，一起往前"
          invalid={Boolean(bioError)}
          className="w-full resize-none"
        />
        <ErrorText>{bioError}</ErrorText>
      </Card>

      <Card className="mt-3">
        <CardHead icon={Palette} tone="coral" title="頭像顏色" id="me-tone" />
        <div className="flex justify-between" role="radiogroup" aria-labelledby="me-tone">
          {TONES.map((t) => {
            const selected = t.tone === tone;
            return (
              <button
                key={t.tone}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={t.label}
                title={t.label}
                onClick={() => setTone(t.tone)}
                className={cn(
                  "inline-flex h-12 w-12 items-center justify-center rounded-full transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sea-500",
                  SWATCH[t.tone],
                  selected && "scale-110 ring-4 ring-sea-200",
                )}
              >
                {selected && <Check size={22} strokeWidth={3} aria-hidden />}
              </button>
            );
          })}
        </div>
      </Card>

      <BigButton type="submit" icon={Check} className="mt-4 w-full" disabled={!canSave}>
        儲存
      </BigButton>
    </form>
  );
}
