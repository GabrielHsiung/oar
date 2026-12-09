"use client";

import { Ban, Bell, Quote, Clock3, Globe, ImageIcon, Info, KeyRound, LogOut, MessageSquareHeart, RotateCcw, Sparkles, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { PlusBadge } from "@/components/plus/PlusBadge";
import { usePlan } from "@/components/plus/usePlan";
import { ProfileCard } from "@/components/profile/ProfileCard";
import { useEncouragePrefs } from "@/components/encourage/Encourage";
import { DeleteAccountSheet, SignOutSheet } from "@/components/settings/AccountSheets";
import { SettingsGroup, SettingsRow } from "@/components/settings/Grouped";
import { LANGUAGE_LABEL, timezoneSummary, useLanguagePref } from "@/components/settings/prefs";
import { FeedbackSheet, RatingSheet } from "@/components/settings/SupportSheets";
import { Page, PrototypeBadge } from "@/components/ui/Layout";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { getFrame } from "@/lib/frames";
import { getProfile, myBlockedPeople } from "@/lib/selectors";
import { APP_VERSION } from "@/lib/store/actions";
import { usePrototype } from "@/lib/store/prototype-store";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const NUDGE_LABEL: Record<number, string> = { 0: "隨時可以敲", 60: "1 分鐘一次", 600: "10 分鐘一次", 3600: "1 小時一次", [-1]: "不接受敲" };

/** 登入中的 Email（正式模式） */
function useSignedInEmail() {
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    let alive = true;
    void client.auth.getUser().then(({ data }) => {
      if (alive) setEmail(data.user?.email ?? null);
    });
    return () => {
      alive = false;
    };
  }, []);
  return email;
}

type SheetId = "rating" | "feedback" | "signout" | "delete" | "reset" | null;

/**
 * 我（v14 設定頁）：像 iOS「設定」——上面一張個人卡片，下面一組一組的清單，
 * 細節推進子頁（/me/…），會改到東西的動作都先用面板確認。危險的動作放最下面。
 */
export default function MePage() {
  const { state, actions, mode } = usePrototype();
  const toast = useToast();
  const me = getProfile(state, state.currentUserId);
  const { isPlus, until } = usePlan();
  const lang = useLanguagePref();
  const email = useSignedInEmail();
  const encourage = useEncouragePrefs();
  const [sheet, setSheet] = useState<SheetId>(null);
  const close = () => setSheet(null);

  const blocked = myBlockedPeople(state).length;
  const frame = getFrame(me?.frame);
  const live = mode === "live";

  return (
    <Page className="pb-10">
      <header className="flex items-end justify-between px-1 pt-[max(env(safe-area-inset-top),1rem)] pb-3">
        <h1 className="text-[30px] leading-tight font-black text-ink-900">設定</h1>
        <PrototypeBadge className="mb-1.5" />
      </header>

      {me ? (
        <ProfileCard key={me.id} profile={me} />
      ) : (
        <div className="h-[9.5rem] animate-pulse rounded-[1.5rem] bg-white shadow-[var(--shadow-card)]" aria-hidden />
      )}

      <SettingsGroup>
        <SettingsRow
          icon={Sparkles}
          color="ink"
          href="/plus"
          title={isPlus ? "拍拍 Plus" : "升級 Plus"}
          subtitle={isPlus ? (until ? `會員到 ${until}` : "謝謝你支持拍拍") : "更多旅程、特別主題、我的相框"}
          trailing={isPlus ? <PlusBadge size="xs" /> : undefined}
        />
      </SettingsGroup>

      <SettingsGroup title="通知">
        <SettingsRow
          icon={Bell}
          color="coral"
          href="/me/notifications"
          title="通知與敲一下"
          value={NUDGE_LABEL[me?.nudgeGapSeconds ?? 0] ?? "自訂"}
        />
      </SettingsGroup>

      <SettingsGroup title="外觀">
        <SettingsRow
          icon={ImageIcon}
          color="sun"
          href="/me/frame"
          title="我的相框"
          value={isPlus ? (frame?.name ?? "不使用") : undefined}
          trailing={isPlus ? undefined : <PlusBadge size="xs" />}
        />
      </SettingsGroup>

      <SettingsGroup title="一般">
        <SettingsRow icon={Globe} color="sea" href="/me/language" title="語言" value={LANGUAGE_LABEL[lang]} />
        <SettingsRow icon={Clock3} color="sky" href="/me/timezone" title="時區" value={timezoneSummary(me?.timezone)} />
        <SettingsRow icon={Quote} color="leaf" href="/me/encourage" title="每日一句" value={encourage.enabled ? "開啟" : "關閉"} />
      </SettingsGroup>

      <SettingsGroup title="隱私與安全">
        <SettingsRow icon={Ban} color="gray" href="/me/blocked" title="已封鎖的人" value={blocked ? `${blocked} 人` : "沒有"} />
      </SettingsGroup>

      <SettingsGroup title="支援">
        <SettingsRow icon={Star} color="sun" title="給拍拍評分" onClick={() => setSheet("rating")} />
        <SettingsRow icon={MessageSquareHeart} color="leaf" title="意見回饋／回報問題" onClick={() => setSheet("feedback")} />
        <SettingsRow icon={Info} color="gray" href="/me/about" title="關於拍拍" value={`版本 ${APP_VERSION}`} />
      </SettingsGroup>

      {live ? (
        <SettingsGroup title="帳號">
          <SettingsRow icon={KeyRound} color="sea" href="/me/account" title="登入方式" subtitle={email ?? "…"} />
          <SettingsRow icon={LogOut} color="gray" title="登出" onClick={() => setSheet("signout")} chevron={false} />
        </SettingsGroup>
      ) : (
        <SettingsGroup title="示範模式" footer="資料只存在這個瀏覽器，不會上傳。">
          <SettingsRow icon={RotateCcw} color="sun" title="重設示範資料" onClick={() => setSheet("reset")} chevron={false} />
        </SettingsGroup>
      )}

      <SettingsGroup footer={live ? "刪除後，你的資料會永久消失。" : undefined}>
        <SettingsRow title="刪除帳號" tone="center-danger" onClick={() => setSheet("delete")} />
      </SettingsGroup>

      <p className="mt-8 text-center text-[12px] text-ink-300">拍拍 Paipai · {APP_VERSION}</p>

      <RatingSheet open={sheet === "rating"} onClose={close} />
      <FeedbackSheet open={sheet === "feedback"} onClose={close} />
      {live && <SignOutSheet open={sheet === "signout"} onClose={close} />}
      <DeleteAccountSheet open={sheet === "delete"} onClose={close} />
      {!live && (
        <Sheet open={sheet === "reset"} onClose={close} title="重設示範資料？">
          <p className="px-1 text-[15px] leading-relaxed text-ink-700">房間、紀錄、照片都會回到一開始的示範內容（只影響這個瀏覽器）。</p>
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button type="button" onClick={close} className="press h-13 rounded-2xl bg-white text-[15px] font-bold text-ink-700 shadow-[var(--shadow-card)]">
              先不要
            </button>
            <button
              type="button"
              onClick={() => {
                actions.resetPrototype();
                close();
                toast("示範資料已重設", "success");
              }}
              className="press h-13 rounded-2xl bg-ink-900 text-[15px] font-bold text-white"
            >
              重設
            </button>
          </div>
        </Sheet>
      )}
    </Page>
  );
}
