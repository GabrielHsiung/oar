"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { IconButton } from "./Button";

/**
 * 底部彈出面板（手機）／置中對話框（桌面）。用原生 <dialog>，自帶 Esc 關閉與焦點管理。
 * 動畫：開啟時從底部滑上＋背景淡入；關閉時反向（globals.css 的 .oar-sheet）。
 * 關閉動畫用 data-closing ＋ animationend 控制，Safari 也能正常播放。
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // 關閉動畫播放中，內容先不要拿掉
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open) {
      d.removeAttribute("data-closing");
      if (!d.open) d.showModal();
      return;
    }
    if (!d.open) return;
    setClosing(true);
    d.setAttribute("data-closing", "");
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      d.removeEventListener("animationend", onEnd);
      d.removeAttribute("data-closing");
      if (d.open) d.close();
      setClosing(false);
    };
    const onEnd = (e: AnimationEvent) => {
      if (e.target === d) finish();
    };
    d.addEventListener("animationend", onEnd);
    const t = window.setTimeout(finish, 320); // 保險：沒收到 animationend 也會關
    return () => {
      window.clearTimeout(t);
      finish();
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={() => {
        if (open) onClose();
      }}
      onCancel={(e) => {
        // Esc：交給父層把 open 設成 false，才能播放關閉動畫
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="oar-sheet m-0 mt-auto w-full max-w-none rounded-t-3xl bg-mist p-0 text-ink-900 backdrop:bg-ink-900/30 sm:m-auto sm:max-w-md sm:rounded-3xl"
    >
      {(open || closing) && (
        <div className="pb-safe max-h-[85dvh] overflow-y-auto px-5 pt-3">
          <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-sand-300 sm:hidden" aria-hidden />
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">{title}</h2>
            <IconButton label="關閉" onClick={onClose} className="-mr-2">
              <X size={20} />
            </IconButton>
          </div>
          <div className="pb-4">{children}</div>
        </div>
      )}
    </dialog>
  );
}
