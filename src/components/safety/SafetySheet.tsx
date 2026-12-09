"use client";

/**
 * 別人的照片／留言／限時動態上的「⋯」：檢舉、封鎖。
 * 一個面板走完整個流程（選單 → 檢舉理由 → 完成；選單 → 確認封鎖 → 完成），
 * 語氣溫和：不責怪、不嚇人，清楚說會發生什麼、可以怎麼復原。
 */
import { Ban, Check, Flag, ShieldCheck, UserRound } from "lucide-react";
import { useRef, useState } from "react";
import { Mascot } from "@/components/brand/Mascot";
import { Switch } from "@/components/settings/ToggleRow";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { iBlocked } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ID, ReportReason } from "@/lib/types";

export const REPORT_REASONS: { id: ReportReason; label: string; emoji: string }[] = [
  { id: "nudity", label: "不雅或裸露照片", emoji: "🙈" },
  { id: "harassment", label: "騷擾或霸凌", emoji: "😣" },
  { id: "spam", label: "垃圾訊息", emoji: "📢" },
  { id: "violence", label: "暴力或危險", emoji: "⚠️" },
  { id: "other", label: "其他", emoji: "💬" },
];

export interface SafetyTarget {
  /** 被檢舉的是哪一則（不給＝只針對這個人） */
  kind?: "post" | "comment";
  id?: ID;
  roomId?: ID | null;
}

type Step = "menu" | "report" | "block" | "reported" | "blocked";

export function SafetySheet({
  open,
  onClose,
  userId,
  name,
  target,
  start = "menu",
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  userId: ID;
  name: string;
  target?: SafetyTarget;
  /** 直接從某一步開始（例如留言的「檢舉」） */
  start?: "menu" | "report" | "block";
  /** 檢舉或封鎖完成（內容已隱藏）：外層可以順便關掉放大的照片 */
  onDone?: () => void;
}) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const [step, setStep] = useState<Step>(start);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(false);
  const blocked = iBlocked(state, userId);
  // 檢舉／封鎖一送出，那則內容（甚至整個貼文卡片）就會從畫面消失，連帶這個面板也會被拿掉；
  // 所以先顯示「收到了」，等面板關起來（動畫播完）才真的寫入。
  const pending = useRef<(() => void) | null>(null);
  const what = target?.kind === "comment" ? "這則留言" : target?.kind === "post" ? "這張照片" : `${name}`;

  const close = () => {
    onClose();
    const run = pending.current;
    pending.current = null;
    // 關閉動畫結束後再寫入與重設，避免面板內容在滑下去時跳回第一步
    window.setTimeout(() => {
      run?.();
      setStep(start);
      setReason(null);
      setNote("");
      setAlsoBlock(false);
    }, 320);
  };

  const sendReport = () => {
    if (!reason) return;
    if (note.trim().length > 500) return toast("補充說明最多 500 個字。", "error");
    const input = {
      targetType: target?.kind && target.id ? target.kind : ("user" as const),
      targetId: target?.id ?? userId,
      targetUserId: userId,
      roomId: target?.roomId ?? null,
      reason,
      note,
      alsoBlock,
    };
    pending.current = () => {
      const r = actions.report(input);
      if (!r.ok) toast(r.error, "error");
    };
    setStep("reported");
  };

  const block = () => {
    pending.current = () => {
      const r = actions.blockUser(userId);
      if (!r.ok) toast(r.error, "error");
    };
    setStep("blocked");
  };

  const unblock = () => {
    const r = actions.unblockUser(userId);
    if (!r.ok) return toast(r.error, "error");
    toast(`已解除封鎖${name}`, "success");
    close();
  };

  const finish = () => {
    close();
    onDone?.();
  };

  const title =
    step === "report" ? `檢舉${what}` : step === "block" ? `封鎖${name}？` : step === "reported" || step === "blocked" ? "" : what === name ? name : what;

  return (
    <Sheet open={open} onClose={close} title={title || "謝謝你"}>
      {step === "menu" && (
        <div className="overflow-hidden rounded-[1.25rem] bg-white shadow-[var(--shadow-card)]">
          {target?.kind && (
            <MenuRow icon={Flag} label={`檢舉${what}`} onClick={() => setStep("report")} />
          )}
          {!target?.kind && <MenuRow icon={Flag} label={`檢舉${name}`} onClick={() => setStep("report")} />}
          <div className="ml-14 h-px bg-line" aria-hidden />
          {blocked ? (
            <MenuRow icon={UserRound} label={`解除封鎖${name}`} onClick={unblock} />
          ) : (
            <MenuRow icon={Ban} label={`封鎖${name}`} danger onClick={() => setStep("block")} />
          )}
        </div>
      )}

      {step === "report" && (
        <div>
          <p className="px-1 text-[14px] leading-relaxed text-ink-500">
            謝謝你告訴我們。檢舉是匿名的，{name}不會知道是誰。
          </p>
          <div role="radiogroup" aria-label="檢舉原因" className="mt-3 overflow-hidden rounded-[1.25rem] bg-white shadow-[var(--shadow-card)]">
            {REPORT_REASONS.map((r, i) => {
              const on = reason === r.id;
              return (
                <div key={r.id}>
                  {i > 0 && <div className="ml-14 h-px bg-line" aria-hidden />}
                  <button
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setReason(r.id)}
                    className="flex min-h-[3.25rem] w-full items-center gap-3 px-4 text-left active:bg-sand-100"
                  >
                    <span className="inline-flex h-[30px] w-[30px] items-center justify-center text-[20px]" aria-hidden>
                      {r.emoji}
                    </span>
                    <span className={cn("flex-1 text-[16px]", on ? "font-semibold text-ink-900" : "text-ink-900")}>{r.label}</span>
                    <span className="inline-flex w-6 justify-end text-sea-500" aria-hidden>
                      {on && <Check size={20} strokeWidth={2.8} />}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
          <label className="mt-4 block">
            <span className="mb-1.5 block px-1 text-[13px] font-medium text-ink-500">想補充什麼嗎？（選填）</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 500))}
              rows={3}
              placeholder="發生了什麼事，讓我們更快處理"
              className="block w-full resize-none rounded-2xl bg-white px-4 py-3 text-[15px] text-ink-900 shadow-[var(--shadow-card)] outline-none placeholder:text-ink-300 focus:ring-2 focus:ring-sea-300"
            />
          </label>
          {!blocked && (
            <button
              type="button"
              role="switch"
              aria-checked={alsoBlock}
              onClick={() => setAlsoBlock((v) => !v)}
              className="mt-3 flex min-h-14 w-full items-center gap-3 rounded-2xl bg-white px-4 text-left shadow-[var(--shadow-card)]"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-ink-900">同時封鎖{name}</span>
                <span className="block text-[13px] text-ink-500">你們不會再看到彼此的照片</span>
              </span>
              <Switch on={alsoBlock} />
            </button>
          )}
          <button
            type="button"
            disabled={!reason}
            onClick={sendReport}
            className="press mt-5 flex h-13 w-full items-center justify-center rounded-2xl bg-ink-900 text-[16px] font-bold text-white disabled:opacity-35"
          >
            送出檢舉
          </button>
        </div>
      )}

      {step === "block" && (
        <div>
          <ul className="space-y-3 rounded-[1.25rem] bg-white p-4 text-[15px] leading-relaxed text-ink-700 shadow-[var(--shadow-card)]">
            <li className="flex gap-2.5">
              <span aria-hidden>🙈</span>你們不會再看到彼此的照片、留言和限時動態
            </li>
            <li className="flex gap-2.5">
              <span aria-hidden>🔕</span>
              {name}不能再敲你
            </li>
            <li className="flex gap-2.5">
              <span aria-hidden>🤫</span>不會通知對方；隨時可以在「設定 › 已封鎖的人」解除
            </li>
          </ul>
          <p className="mt-3 px-1 text-[13px] leading-relaxed text-ink-500">你們還是會在同一個房間裡，房間的共同進度照常計算。</p>
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => (start === "block" ? close() : setStep("menu"))}
              className="press h-13 rounded-2xl bg-white text-[15px] font-bold text-ink-700 shadow-[var(--shadow-card)]"
            >
              先不要
            </button>
            <button type="button" onClick={block} className="press h-13 rounded-2xl bg-coral-400 text-[15px] font-bold text-white">
              封鎖
            </button>
          </div>
        </div>
      )}

      {(step === "reported" || step === "blocked") && (
        <div className="flex flex-col items-center pb-1 text-center">
          <Mascot mood="happy" size={96} />
          <p className="mt-3 text-[19px] font-bold text-ink-900">{step === "reported" ? "收到了，謝謝你" : `已封鎖${name}`}</p>
          <p className="mt-1.5 max-w-[19rem] text-[14px] leading-relaxed text-ink-500">
            {step === "reported"
              ? `${target?.kind ? `${what}已經從你的畫面拿掉了。` : ""}我們會盡快看過${alsoBlock ? `，也幫你封鎖了${name}` : ""}。`
              : "你們不會再看到彼此的內容。想解除的話，到「設定 › 已封鎖的人」。"}
          </p>
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-leaf-50 px-3 py-1.5 text-[13px] font-semibold text-leaf-600">
            <ShieldCheck size={15} aria-hidden />
            拍拍想讓每個人都安心
          </span>
          <button type="button" onClick={finish} className="press mt-5 h-13 w-full rounded-2xl bg-ink-900 text-[16px] font-bold text-white">
            好
          </button>
        </div>
      )}
    </Sheet>
  );
}

function MenuRow({ icon: Icon, label, onClick, danger }: { icon: typeof Flag; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-[3.4rem] w-full items-center gap-3 px-4 text-left active:bg-sand-100">
      <span className={cn("inline-flex h-[30px] w-[30px] items-center justify-center rounded-[9px]", danger ? "bg-coral-100 text-coral-700" : "bg-sand-100 text-ink-700")} aria-hidden>
        <Icon size={17} strokeWidth={2.3} />
      </span>
      <span className={cn("flex-1 text-[16px]", danger ? "font-medium text-coral-700" : "text-ink-900")}>{label}</span>
    </button>
  );
}
