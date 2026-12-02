"use client";

import { Check, Palette, Sailboat, UserRound } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BigButton, CardHead, ErrorText, IconInput } from "@/components/entry/ui";
import { Card } from "@/components/ui/App";
import { Page } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { AvatarTone } from "@/lib/types";
import { safeNextPath } from "./next-path";

const TONES: { tone: AvatarTone; label: string }[] = [
  { tone: "sea", label: "海藍" },
  { tone: "leaf", label: "葉綠" },
  { tone: "sun", label: "暖陽" },
  { tone: "coral", label: "珊瑚" },
  { tone: "sand", label: "沙灘" },
];

/** 大頭像預覽（與 Avatar 同色系） */
const PREVIEW: Record<AvatarTone, string> = {
  sea: "bg-sea-100 text-sea-700",
  leaf: "bg-leaf-100 text-leaf-600",
  sun: "bg-sun-100 text-sun-700",
  coral: "bg-coral-100 text-coral-700",
  sand: "bg-sand-200 text-ink-700",
};

/** 圓形色塊 */
const SWATCH: Record<AvatarTone, string> = {
  sea: "bg-sea-400 text-white",
  leaf: "bg-leaf-500 text-white",
  sun: "bg-sun-400 text-white",
  coral: "bg-coral-400 text-white",
  sand: "bg-sand-300 text-ink-900",
};

const MAX_NAME = 30;

/** 第一次登入：設定顯示名稱與頭像顏色 */
export function WelcomeForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const toast = useToast();

  const [userId, setUserId] = useState<string>();
  const [name, setName] = useState("");
  const [tone, setTone] = useState<AvatarTone>("sea");
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      router.replace(next);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (cancelled) return;
      if (!data.user) {
        router.replace(`/login?next=${encodeURIComponent(`/welcome?next=${encodeURIComponent(next)}`)}`);
        return;
      }
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name, avatar_tone")
        .eq("id", data.user.id)
        .maybeSingle();
      if (cancelled) return;
      setUserId(data.user.id);
      if (profile) {
        setName(profile.display_name ?? "");
        if (TONES.some((t) => t.tone === profile.avatar_tone)) setTone(profile.avatar_tone as AvatarTone);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [next, router]);

  const trimmed = name.trim();
  const length = [...trimmed].length;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !userId || saving) return;
    if (length < 1) {
      setError("請輸入名稱，夥伴會用這個名字認出你。");
      return;
    }
    if (length > MAX_NAME) {
      setError(`名稱最多 ${MAX_NAME} 個字。`);
      return;
    }
    setSaving(true);
    const { error: profileError } = await supabase
      .from("profiles")
      .update({ display_name: trimmed, avatar_tone: tone })
      .eq("id", userId);
    if (profileError) {
      setSaving(false);
      toast("儲存失敗，請再試一次。", "error");
      return;
    }
    const { error: metaError } = await supabase.auth.updateUser({ data: { display_name: trimmed } });
    if (metaError) {
      setSaving(false);
      toast("儲存失敗，請再試一次。", "error");
      return;
    }
    toast("設定完成，出發吧！", "success");
    // 整頁載入，讓資料層讀到新的名稱
    window.location.assign(next);
  };

  return (
    <Page className="flex min-h-dvh flex-col pt-12 pb-10">
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col">
        <div className="flex flex-col items-center text-center">
          <span
            className={cn(
              "inline-flex h-28 w-28 items-center justify-center rounded-full text-[44px] font-bold shadow-[var(--shadow-float)] ring-4 ring-white transition-colors",
              PREVIEW[tone],
            )}
            aria-hidden
          >
            {(trimmed || "你").slice(0, 1)}
          </span>
          <h1 className="mt-5 text-[26px] font-bold leading-tight text-ink-900">歡迎上船</h1>
          <p className="mt-1.5 text-[15px] text-ink-500">夥伴會看到你的名字和顏色</p>
        </div>

        <Card className="mt-8">
          <CardHead
            icon={UserRound}
            title="名稱"
            htmlFor="display-name"
            trailing={
              <span className={cn("tabular text-[13px]", length > MAX_NAME ? "text-coral-700" : "text-ink-500")}>
                {length}/{MAX_NAME}
              </span>
            }
          />
          <IconInput
            id="display-name"
            autoComplete="nickname"
            placeholder="例如：小約"
            value={name}
            disabled={!userId}
            invalid={Boolean(error)}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(undefined);
            }}
          />
          <ErrorText>{error}</ErrorText>
        </Card>

        <Card className="mt-3">
          <CardHead icon={Palette} title="顏色" id="tone-label" />
          <div className="flex justify-between" role="radiogroup" aria-labelledby="tone-label">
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
                    selected ? "scale-110 ring-4 ring-sea-200" : "",
                  )}
                >
                  {selected && <Check size={22} strokeWidth={3} aria-hidden />}
                </button>
              );
            })}
          </div>
        </Card>

        <div className="mt-auto pt-8">
          <BigButton type="submit" icon={Sailboat} className="w-full" disabled={!userId || saving}>
            {saving ? "儲存中…" : "出發"}
          </BigButton>
        </div>
      </form>
    </Page>
  );
}
