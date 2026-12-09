"use client";

/* eslint-disable @next/next/no-img-element -- 截圖預覽是 data URL／簽名網址 */
import { Bug, ImagePlus, Lightbulb, Loader2, Star, X } from "lucide-react";
import { useRef, useState } from "react";
import { Mascot } from "@/components/brand/Mascot";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { uploadFeedbackShot, usePhotoUrl } from "@/lib/photos";
import { appPlatform } from "@/lib/store/actions";
import { usePrototype } from "@/lib/store/prototype-store";

const STAR_WORDS = ["", "還要再加油", "普普通通", "還不錯", "很喜歡", "超喜歡！"];

const textareaCls =
  "block w-full resize-none rounded-2xl bg-white px-4 py-3 text-[15px] leading-relaxed text-ink-900 shadow-[var(--shadow-card)] outline-none placeholder:text-ink-300 focus:ring-2 focus:ring-sea-300";
const primaryCls = "press mt-5 flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-ink-900 text-[16px] font-bold text-white disabled:opacity-35";

/* ───────── 給拍拍評分 ───────── */

export function RatingSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { actions } = usePrototype();
  const toast = useToast();
  const [stars, setStars] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const close = () => {
    onClose();
    window.setTimeout(() => {
      setStars(0);
      setMessage("");
      setDone(false);
    }, 320);
  };

  const send = async () => {
    if (!stars || busy) return;
    setBusy(true);
    const r = await actions.submitFeedback({ kind: "rating", stars, message });
    setBusy(false);
    if (!r.ok) return toast(r.error, "error");
    setDone(true);
  };

  const native = typeof window !== "undefined" && appPlatform() !== "web";

  return (
    <Sheet open={open} onClose={close} title={done ? "謝謝你" : "給拍拍評分"}>
      {!done ? (
        <div className="flex flex-col items-center text-center">
          <Mascot mood={stars >= 4 ? "clap" : stars ? "happy" : "wow"} size={84} />
          <p className="mt-2 text-[16px] font-semibold text-ink-900">用起來感覺怎麼樣？</p>
          <div className="mt-3 flex gap-1.5" role="radiogroup" aria-label="幾顆星">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={stars === n}
                aria-label={`${n} 顆星`}
                onClick={() => setStars(n)}
                className="inline-flex h-12 w-12 items-center justify-center rounded-full transition-transform active:scale-90"
              >
                <Star
                  size={34}
                  strokeWidth={1.8}
                  className={cn("transition-colors", n <= stars ? "fill-sun-400 text-sun-400" : "text-ink-300")}
                  aria-hidden
                />
              </button>
            ))}
          </div>
          <p className="mt-1 h-5 text-[14px] font-medium text-sun-700">{STAR_WORDS[stars]}</p>
          {stars > 0 && (
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, 2000))}
              rows={3}
              placeholder={stars >= 4 ? "最喜歡哪個地方？（選填）" : "哪裡可以更好？（選填）"}
              className={cn(textareaCls, "anim-in mt-4 text-left")}
            />
          )}
          <button type="button" disabled={!stars || busy} onClick={() => void send()} className={primaryCls}>
            {busy && <Loader2 size={18} className="animate-spin" aria-hidden />}
            送出
          </button>
        </div>
      ) : (
        <Thanks
          title={stars >= 4 ? "謝謝你喜歡拍拍！" : "謝謝你老實告訴我們"}
          body={
            stars >= 4
              ? native
                ? "等拍拍在 App Store 和 Google Play 上架後，也歡迎到商店留個評價，讓更多朋友找到我們。"
                : "你的一句話，是我們繼續做下去的動力。"
              : "每一則我們都會認真看，下一版會更好。"
          }
          onClose={close}
        />
      )}
    </Sheet>
  );
}

/* ───────── 意見回饋／回報問題 ───────── */

export function FeedbackSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const [kind, setKind] = useState<"feedback" | "bug">("feedback");
  const [message, setMessage] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const preview = usePhotoUrl(photo);

  const close = () => {
    onClose();
    window.setTimeout(() => {
      setMessage("");
      setPhoto(null);
      setDone(false);
      setKind("feedback");
    }, 320);
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      setPhoto(await uploadFeedbackShot(file, state.currentUserId));
    } catch (e) {
      toast(e instanceof Error ? e.message : "截圖上傳失敗", "error");
    } finally {
      setUploading(false);
      if (input.current) input.current.value = "";
    }
  };

  const send = async () => {
    if (!message.trim() || busy || uploading) return;
    setBusy(true);
    const r = await actions.submitFeedback({ kind, message, photo });
    setBusy(false);
    if (!r.ok) return toast(r.error, "error");
    setDone(true);
  };

  return (
    <Sheet open={open} onClose={close} title={done ? "謝謝你" : "意見回饋"}>
      {!done ? (
        <div>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="想告訴我們什麼">
            {(
              [
                { id: "feedback", label: "想法或建議", Icon: Lightbulb },
                { id: "bug", label: "回報問題", Icon: Bug },
              ] as const
            ).map(({ id, label, Icon }) => {
              const on = kind === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setKind(id)}
                  className={cn(
                    "flex h-12 items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold transition-colors",
                    on ? "bg-sea-500 text-white" : "bg-white text-ink-700 shadow-[var(--shadow-card)]",
                  )}
                >
                  <Icon size={18} aria-hidden />
                  {label}
                </button>
              );
            })}
          </div>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value.slice(0, 2000))}
            rows={5}
            aria-label="內容"
            placeholder={kind === "bug" ? "發生了什麼事？在哪一頁、按了什麼之後…" : "想要什麼功能、哪裡用起來卡卡的，都可以說"}
            className={cn(textareaCls, "mt-3")}
          />
          <div className="mt-3 flex items-center gap-3">
            {photo ? (
              <span className="relative h-16 w-16 overflow-hidden rounded-2xl bg-sand-200 shadow-[var(--shadow-card)]">
                {preview && <img src={preview} alt="截圖" className="h-full w-full object-cover" />}
                <button
                  type="button"
                  onClick={() => setPhoto(null)}
                  aria-label="移除截圖"
                  className="absolute top-1 right-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-ink-900/60 text-white"
                >
                  <X size={14} aria-hidden />
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => input.current?.click()}
                disabled={uploading}
                className="press inline-flex h-12 items-center gap-2 rounded-2xl bg-white px-4 text-[14px] font-semibold text-ink-700 shadow-[var(--shadow-card)] disabled:opacity-60"
              >
                {uploading ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <ImagePlus size={18} aria-hidden />}
                附上截圖（選填）
              </button>
            )}
            <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
          </div>
          <p className="mt-3 px-1 text-[12px] leading-relaxed text-ink-500">會一起送出 App 版本與平台（網頁／iOS／Android），方便我們找問題。</p>
          <button type="button" disabled={!message.trim() || busy || uploading} onClick={() => void send()} className={primaryCls}>
            {busy && <Loader2 size={18} className="animate-spin" aria-hidden />}
            送出
          </button>
        </div>
      ) : (
        <Thanks
          title="收到了，謝謝你"
          body={kind === "bug" ? "我們會盡快找出問題。修好之後，下一版就會更順。" : "每一個想法我們都會讀，拍拍會越來越好用。"}
          onClose={close}
        />
      )}
    </Sheet>
  );
}

function Thanks({ title, body, onClose }: { title: string; body: string; onClose: () => void }) {
  return (
    <div className="flex flex-col items-center pb-1 text-center">
      <Mascot mood="clap" size={96} />
      <p className="mt-3 text-[19px] font-bold text-ink-900">{title}</p>
      <p className="mt-1.5 max-w-[19rem] text-[14px] leading-relaxed text-ink-500">{body}</p>
      <button type="button" onClick={onClose} className="press mt-5 h-13 w-full rounded-2xl bg-ink-900 text-[16px] font-bold text-white">
        好
      </button>
    </div>
  );
}
