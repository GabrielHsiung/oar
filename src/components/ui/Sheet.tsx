"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { IconButton } from "./Button";

/**
 * 底部彈出面板（手機）／置中對話框（桌面）。用原生 <dialog>，自帶 Esc 關閉與焦點管理。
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

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-0 mt-auto w-full max-w-none rounded-t-3xl bg-[#f4f5f2] p-0 text-ink-900 backdrop:bg-ink-900/30 sm:m-auto sm:max-w-md sm:rounded-3xl"
    >
      {open && (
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
