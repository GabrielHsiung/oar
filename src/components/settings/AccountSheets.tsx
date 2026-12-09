"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { useSignOut } from "@/components/auth/SignOutButton";
import { Mascot } from "@/components/brand/Mascot";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { usePrototype } from "@/lib/store/prototype-store";

const softCls = "press h-13 rounded-2xl bg-white text-[15px] font-bold text-ink-700 shadow-[var(--shadow-card)]";
const dangerCls = "press flex h-13 items-center justify-center gap-2 rounded-2xl bg-coral-400 text-[15px] font-bold text-white disabled:opacity-40";

/* ───────── 登出 ───────── */

export function SignOutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { signOut, busy } = useSignOut();
  return (
    <Sheet open={open} onClose={onClose} title="要登出嗎？">
      <div className="flex flex-col items-center text-center">
        <Mascot mood="wave" size={84} />
        <p className="mt-2 max-w-[19rem] text-[15px] leading-relaxed text-ink-700">下次用同一個帳號登入，房間、紀錄和照片都還在。</p>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <button type="button" onClick={onClose} className={softCls}>
          先不要
        </button>
        <button type="button" onClick={() => void signOut()} disabled={busy} className={dangerCls}>
          {busy && <Loader2 size={18} className="animate-spin" aria-hidden />}
          登出
        </button>
      </div>
    </Sheet>
  );
}

/* ───────── 刪除帳號（兩步：先說清楚會發生什麼，再輸入「刪除」） ───────── */

const CONFIRM_WORD = "刪除";

export function DeleteAccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { actions, mode } = usePrototype();
  const toast = useToast();
  const [step, setStep] = useState<1 | 2>(1);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const demo = mode === "demo";

  const close = () => {
    if (busy) return;
    onClose();
    window.setTimeout(() => {
      setStep(1);
      setTyped("");
    }, 320);
  };

  const confirm = async () => {
    if (typed.trim() !== CONFIRM_WORD || busy) return;
    setBusy(true);
    const r = await actions.deleteAccount();
    if (!r.ok) {
      setBusy(false);
      toast(r.error, "error");
      return;
    }
    if (demo) {
      setBusy(false);
      close();
      toast("示範資料已全部清除", "success");
      return;
    }
    // 正式模式：帳號已刪除並登出，回到首頁
    window.location.assign("/");
  };

  return (
    <Sheet open={open} onClose={close} title={step === 1 ? "刪除帳號" : "最後確認"}>
      {step === 1 ? (
        <div>
          <p className="px-1 text-[15px] leading-relaxed text-ink-700">
            {demo ? "示範模式沒有真的帳號：這會清除這個瀏覽器裡的所有示範資料。" : "刪除後，這些資料都會永久消失，沒辦法復原："}
          </p>
          {!demo && (
            <ul className="mt-3 space-y-3 rounded-[1.25rem] bg-white p-4 text-[15px] leading-relaxed text-ink-700 shadow-[var(--shadow-card)]">
              <li className="flex gap-2.5">
                <span aria-hidden>🙂</span>你的名字、頭像和自我介紹
              </li>
              <li className="flex gap-2.5">
                <span aria-hidden>📸</span>你的紀錄、照片、心得、留言和回應
              </li>
              <li className="flex gap-2.5">
                <span aria-hidden>⛵</span>
                <span>
                  你開的房間：還有其他夥伴的，會交給最早加入的夥伴繼續；只有你一個人的，會一起刪除
                </span>
              </li>
            </ul>
          )}
          <p className="mt-3 px-1 text-[13px] leading-relaxed text-ink-500">
            只是想休息一下的話，可以先登出，或把房間封存起來。
          </p>
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button type="button" onClick={close} className={softCls}>
              先不要
            </button>
            <button type="button" onClick={() => setStep(2)} className={cn(dangerCls, "bg-coral-100 text-coral-700")}>
              繼續
            </button>
          </div>
        </div>
      ) : (
        <div>
          <p className="px-1 text-[15px] leading-relaxed text-ink-700">
            請在下面輸入「<b className="font-bold text-coral-700">{CONFIRM_WORD}</b>」兩個字，確認要{demo ? "清除示範資料" : "永久刪除帳號"}。
          </p>
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            aria-label={`輸入「${CONFIRM_WORD}」確認`}
            placeholder={CONFIRM_WORD}
            className="mt-3 block h-13 w-full rounded-2xl bg-white px-4 text-center text-[18px] font-semibold tracking-widest text-ink-900 shadow-[var(--shadow-card)] outline-none placeholder:text-ink-300 focus:ring-2 focus:ring-coral-400"
          />
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button type="button" onClick={close} disabled={busy} className={softCls}>
              取消
            </button>
            <button type="button" onClick={() => void confirm()} disabled={typed.trim() !== CONFIRM_WORD || busy} className={dangerCls}>
              {busy && <Loader2 size={18} className="animate-spin" aria-hidden />}
              {demo ? "清除" : "永久刪除"}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
