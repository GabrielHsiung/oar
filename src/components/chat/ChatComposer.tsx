"use client";

import { ArrowDown, SendHorizontal } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { PhotoPicker } from "@/components/ui/PhotoPicker";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { usePrototype } from "@/lib/store/prototype-store";

const LINE_HEIGHT = 22;
const MAX_LINES = 4;
const MAX_LEN = 2000;

/**
 * 底部固定輸入列：相機、自動長高的文字框（最多 4 行）、圓形送出鈕。
 * 桌面 Enter 送出、Shift+Enter 換行；手機（觸控）Enter 換行。
 * showJump：使用者在看舊訊息時有新訊息，浮在輸入列上方的「新訊息 ↓」。
 */
export function ChatComposer({
  roomId,
  showJump,
  onJump,
  onSent,
}: {
  roomId: string;
  showJump: boolean;
  onJump: () => void;
  onSent: () => void;
}) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);

  // 自動長高
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, LINE_HEIGHT * MAX_LINES + 20)}px`;
  }, [text]);

  const canSend = text.trim().length > 0 || photo !== null;

  const send = () => {
    if (!canSend) return;
    const r = actions.sendMessage(roomId, text, photo);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    setText("");
    setPhoto(null);
    onSent();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    // 觸控裝置：Enter 換行，用送出鈕送出
    if (window.matchMedia("(pointer: coarse)").matches) return;
    e.preventDefault();
    send();
  };

  return (
    <div className="relative">
      {showJump && (
        <button
          type="button"
          onClick={onJump}
          className="absolute -top-14 left-1/2 flex h-11 -translate-x-1/2 items-center gap-1.5 rounded-full bg-sea-600 px-4 text-[13px] font-semibold text-white shadow-[var(--shadow-float)] transition-transform active:scale-95"
        >
          新訊息
          <ArrowDown size={16} strokeWidth={2.4} aria-hidden />
        </button>
      )}
      <div className="border-t border-line/60 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-lg items-end gap-2 px-3 py-2">
          <PhotoPicker value={photo} onChange={setPhoto} roomId={roomId} userId={state.currentUserId} size="sm" label="照片" />
          <label className="sr-only" htmlFor="chat-input">
            訊息
          </label>
          <textarea
            id="chat-input"
            ref={area}
            rows={1}
            value={text}
            maxLength={MAX_LEN}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="說點什麼…"
            enterKeyHint="enter"
            className="min-h-12 flex-1 resize-none rounded-3xl bg-sand-100 px-4 py-[13px] text-[16px] text-ink-900 outline-none placeholder:text-ink-300 focus:ring-2 focus:ring-sea-300"
            style={{ lineHeight: `${LINE_HEIGHT}px` }}
          />
          <button
            type="button"
            onClick={send}
            disabled={!canSend}
            aria-label="送出"
            className={cn(
              "flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-[transform,background-color] active:scale-90",
              canSend ? "bg-sea-500 text-white shadow-[var(--shadow-card)]" : "bg-sand-200 text-ink-300",
            )}
          >
            <SendHorizontal size={22} strokeWidth={2.2} />
          </button>
        </div>
      </div>
    </div>
  );
}
