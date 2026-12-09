"use client";

import type { UserIdentity } from "@supabase/supabase-js";
import { Check, Loader2, Mail } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { GoogleG } from "@/components/auth/GoogleLogin";
import { linkErrorKind, startNativeGoogleLink, useNativeOAuthCallback } from "@/components/auth/native-oauth";
import { RowIcon, SettingsGroup, SettingsPage } from "@/components/settings/Grouped";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { haptics } from "@/lib/haptics";
import { nativeOAuthAvailable } from "@/lib/native";
import { usePrototype } from "@/lib/store/prototype-store";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const ERRORS: Record<string, string> = {
  manual_off: "連結 Google 還沒開放，請稍後再試。",
  already: "這個 Google 帳號已經用來登入另一個拍拍帳號了。",
  google_off: "Google 登入目前沒有開啟。",
  google_failed: "沒有連結成功，再試一次看看。",
  google_verifier: "連結逾時了，再按一次「連結」。",
};

const NEXT = "/me/account?linked=google";

/**
 * 設定 › 登入方式：看自己用哪些方式登入，可以加上／拿掉 Google。
 * 同一個 Email 的 Google 帳號第一次登入時 Supabase 會自動合併；這裡處理「不同 Email」或想先綁好的情況。
 * 至少要留一種登入方式，所以只剩 Google 時不能解除。
 */
export default function AccountPage() {
  const { mode } = usePrototype();
  const toast = useToast();
  const [ids, setIds] = useState<UserIdentity[] | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const load = useCallback(async () => {
    const sb = getSupabaseBrowserClient();
    if (!sb) return setIds([]);
    const [{ data: u }, { data: i }] = await Promise.all([sb.auth.getUser(), sb.auth.getUserIdentities()]);
    setEmail(u.user?.email ?? null);
    setIds(i?.identities ?? []);
  }, []);

  useEffect(() => {
    void load();
    const q = new URLSearchParams(window.location.search);
    const err = q.get("error");
    if (err) toast(ERRORS[err] ?? ERRORS.google_failed, "error");
    if (q.get("linked") === "google") {
      haptics.success();
      toast("已連結 Google，下次可以直接用 Google 登入");
    }
    if (err || q.get("linked")) window.history.replaceState(null, "", "/me/account");
  }, [load, toast]);

  // App：從系統瀏覽器回來（成功時會整頁導回 NEXT）
  useNativeOAuthCallback((e) => {
    setBusy(false);
    toast(ERRORS[e] ?? ERRORS.google_failed, "error");
  });

  const google = ids?.find((x) => x.provider === "google");
  const canUnlink = !!google && (ids?.length ?? 0) > 1;
  const googleEmail = (google?.identity_data as { email?: string } | undefined)?.email;

  const link = async () => {
    const sb = getSupabaseBrowserClient();
    if (!sb) return;
    setBusy(true);
    haptics.light();
    if (nativeOAuthAvailable()) {
      const err = await startNativeGoogleLink(NEXT);
      if (err) {
        setBusy(false);
        toast(ERRORS[err], "error");
      }
      return;
    }
    const redirectTo = `${window.location.origin}/auth/callback?link=google&via=google&next=${encodeURIComponent(NEXT)}`;
    const { error } = await sb.auth.linkIdentity({ provider: "google", options: { redirectTo } });
    if (error) {
      setBusy(false);
      toast(ERRORS[linkErrorKind(error.message)], "error");
    }
  };

  const unlink = async () => {
    const sb = getSupabaseBrowserClient();
    if (!sb || !google) return;
    setBusy(true);
    const { error } = await sb.auth.unlinkIdentity(google);
    setBusy(false);
    setConfirm(false);
    if (error) return toast("沒有解除成功，再試一次看看。", "error");
    haptics.success();
    toast("已解除 Google 連結");
    void load();
  };

  if (mode !== "live") {
    return (
      <SettingsPage title="登入方式">
        <SettingsGroup footer="示範模式不用登入。正式版可以在這裡連結 Google。">
          <div className="flex items-center gap-3 px-4 py-3.5 text-[16px] text-ink-500">示範帳號</div>
        </SettingsGroup>
      </SettingsPage>
    );
  }

  return (
    <SettingsPage title="登入方式">
      <SettingsGroup
        title="可以用這些方式登入"
        footer="連結後，用 Email 驗證碼或 Google 都會登入同一個帳號，房間和照片都在。"
      >
        <div className="flex items-center gap-3 px-4 py-3">
          <RowIcon icon={Mail} color="sea" />
          <div className="min-w-0 flex-1">
            <p className="text-[16px] text-ink-900">Email</p>
            <p className="truncate text-[13px] text-ink-500">{email ?? "…"}</p>
          </div>
          <Check size={18} className="text-sea-500" aria-label="已啟用" />
        </div>

        <div className="flex items-center gap-3 px-4 py-3">
          <span className="inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[9px] bg-white ring-1 ring-line">
            <GoogleG size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[16px] text-ink-900">Google</p>
            <p className="truncate text-[13px] text-ink-500">
              {ids === null ? "讀取中…" : google ? (googleEmail ?? "已連結") : "還沒連結"}
            </p>
          </div>
          {ids === null ? null : google ? (
            canUnlink ? (
              <button
                type="button"
                onClick={() => setConfirm(true)}
                className="press rounded-full px-3 py-1.5 text-[14px] font-semibold text-ink-500"
              >
                解除
              </button>
            ) : (
              <Check size={18} className="text-sea-500" aria-label="已連結" />
            )
          ) : (
            <button
              type="button"
              onClick={() => void link()}
              disabled={busy}
              className="press flex items-center gap-1.5 rounded-full bg-sea-500 px-4 py-1.5 text-[14px] font-bold text-white disabled:opacity-50"
            >
              {busy && <Loader2 size={14} className="animate-spin" aria-hidden />}
              連結
            </button>
          )}
        </div>
      </SettingsGroup>

      <Sheet open={confirm} onClose={() => setConfirm(false)} title="解除 Google 連結？">
        <p className="text-center text-[15px] leading-relaxed text-ink-700">
          之後就只能用 Email 驗證碼登入{email ? `（${email}）` : ""}。帳號和資料都不會受影響。
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setConfirm(false)}
            className="press h-13 rounded-2xl bg-white text-[15px] font-bold text-ink-700 shadow-[var(--shadow-card)]"
          >
            先不要
          </button>
          <button
            type="button"
            onClick={() => void unlink()}
            disabled={busy}
            className="press flex h-13 items-center justify-center gap-2 rounded-2xl bg-coral-400 text-[15px] font-bold text-white disabled:opacity-40"
          >
            {busy && <Loader2 size={18} className="animate-spin" aria-hidden />}
            解除
          </button>
        </div>
      </Sheet>
    </SettingsPage>
  );
}
