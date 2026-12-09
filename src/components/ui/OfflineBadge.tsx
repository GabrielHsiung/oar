"use client";

import { CloudOff, Check, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Mascot } from "@/components/brand/Mascot";
import { getServerSyncStatus, getSyncStatus, retrySyncNow, subscribeSyncStatus } from "@/lib/store/outbox";
import { DATA_MODE } from "@/lib/store/prototype-store";

/**
 * 正式模式的同步狀態（示範模式不顯示）：
 * - 畫面上方中間的小膠囊：「離線中・3 筆待同步」／「同步中…」／「3 筆待同步」，全部送完閃一下「已同步」就收起來。
 * - 第一次打開就沒有網路、手上也沒有上次的資料：整頁的離線畫面（而不是看起來像房間不見了的空白頁）。
 * 也負責註冊 service worker（public/sw.js），讓 App 在沒網路時也打得開。
 */
export function OfflineBadge() {
  if (DATA_MODE !== "live") return null;
  return <LiveOfflineBadge />;
}

function LiveOfflineBadge() {
  const s = useSyncExternalStore(subscribeSyncStatus, getSyncStatus, getServerSyncStatus);
  const [justSynced, setJustSynced] = useState(false);
  const hadPending = useRef(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    // 同一支 sw.js 也負責推播（push.ts），重複註冊沒關係
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, []);

  // 待同步的都送完了：閃一下「已同步」再收起來
  useEffect(() => {
    if (s.pending > 0) {
      hadPending.current = true;
      return;
    }
    if (!hadPending.current || !s.online) return;
    hadPending.current = false;
    setJustSynced(true);
    const t = setTimeout(() => setJustSynced(false), 1600);
    return () => clearTimeout(t);
  }, [s.pending, s.online]);

  if (s.noData) return <OfflineScreen online={s.online} />;

  let label: React.ReactNode = null;
  if (!s.online) {
    label = (
      <>
        <CloudOff size={15} aria-hidden />
        離線中{s.pending > 0 && `・${s.pending} 筆待同步`}
      </>
    );
  } else if (s.pending > 0) {
    label = s.syncing ? (
      <>
        <RefreshCw size={15} className="animate-spin" aria-hidden />
        同步中…
      </>
    ) : (
      <>
        <CloudOff size={15} aria-hidden />
        {s.pending} 筆待同步
      </>
    );
  } else if (justSynced) {
    label = (
      <>
        <Check size={15} aria-hidden />
        已同步
      </>
    );
  }
  if (!label) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-40 flex justify-center px-4"
      style={{ top: "calc(env(safe-area-inset-top) + 6px)" }}
    >
      <button
        type="button"
        onClick={retrySyncNow}
        className="anim-in pointer-events-auto inline-flex h-8 items-center gap-1.5 rounded-full bg-ink-900/75 px-3.5 text-[13px] font-semibold text-white shadow-float backdrop-blur-md"
      >
        {label}
      </button>
    </div>
  );
}

/** 第一次打開就沒網路（沒有任何上次的資料）：友善的離線畫面 */
function OfflineScreen({ online }: { online: boolean }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-mist px-8 text-center" role="alert">
      <Mascot mood="sleepy" size={112} />
      <h1 className="text-xl font-semibold text-ink-900">{online ? "還在連線中…" : "現在沒有網路"}</h1>
      <p className="max-w-[280px] text-[15px] leading-relaxed text-ink-500">
        第一次打開需要網路來載入你的房間。連上之後會自動載入；之後就算沒網路也能先拍、先記，連上再同步。
      </p>
      <button
        type="button"
        onClick={retrySyncNow}
        className="press mt-2 inline-flex h-11 items-center gap-2 rounded-xl bg-sea-500 px-5 text-[15px] font-medium text-white active:bg-sea-700"
      >
        <RefreshCw size={18} aria-hidden />
        再試一次
      </button>
    </div>
  );
}
