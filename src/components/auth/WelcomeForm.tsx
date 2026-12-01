"use client";

import { Sailboat } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Page, Panel } from "@/components/ui/Layout";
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
      <div className="flex items-center gap-2 text-sea-600">
        <Sailboat size={22} aria-hidden />
        <span className="font-semibold text-ink-900">同航 OAR</span>
      </div>

      <h1 className="mt-8 text-xl font-semibold">歡迎上船</h1>
      <p className="mt-1 text-[15px] leading-relaxed text-ink-700">先設定你的名稱和頭像顏色，房間裡的夥伴會看到這些。</p>

      <form onSubmit={submit} noValidate className="mt-6 space-y-6">
        <Panel tone="sand" className="flex items-center gap-3">
          <Avatar name={trimmed || "你"} tone={tone} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-medium text-ink-900">{trimmed || "你的名稱"}</p>
            <p className="text-[13px] text-ink-500">夥伴看到的樣子</p>
          </div>
        </Panel>

        <Field label="顯示名稱" hint={`1–${MAX_NAME} 個字，之後也可以修改。`} htmlFor="display-name" error={error}>
          <Input
            id="display-name"
            autoComplete="nickname"
            placeholder="例如：小約"
            value={name}
            disabled={!userId}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(undefined);
            }}
          />
          <p className={cn("text-right text-[13px] tabular", length > MAX_NAME ? "text-coral-400" : "text-ink-500")}>
            {length}/{MAX_NAME}
          </p>
        </Field>

        <fieldset>
          <legend className="mb-2 block text-sm font-medium text-ink-900">頭像顏色</legend>
          <div className="flex gap-3" role="radiogroup" aria-label="頭像顏色">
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
                    "rounded-full p-1 transition-shadow focus-visible:outline-2 focus-visible:outline-sea-500",
                    selected ? "ring-2 ring-sea-500" : "ring-1 ring-transparent hover:ring-line",
                  )}
                >
                  <Avatar name={trimmed || "你"} tone={t.tone} />
                </button>
              );
            })}
          </div>
        </fieldset>

        <Button type="submit" block size="lg" disabled={!userId || saving}>
          {saving ? "儲存中…" : "完成，開始使用"}
        </Button>
      </form>
    </Page>
  );
}
