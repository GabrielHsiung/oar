"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { cn } from "@/lib/cn";

type Tone = "info" | "success" | "error";
interface ToastItem {
  id: number;
  message: string;
  tone: Tone;
  leaving?: boolean;
}

const ToastContext = createContext<(message: string, tone?: Tone) => void>(() => {});

/** 輕量提示：完成任務的回饋、錯誤訊息。彈入後 2.6 秒淡出消失。 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const show = useCallback((message: string, tone: Tone = "info") => {
    const id = Date.now() + Math.random();
    setItems((xs) => [...xs, { id, message, tone }]);
    setTimeout(() => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, leaving: true } : x))), 2400);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 2620);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-50 flex flex-col items-center gap-2 px-4">
        {items.map((t) => (
          <div
            key={t.id}
            className={cn(
              "rounded-full px-4 py-2 text-sm shadow-md",
              t.leaving ? "toast-out" : "toast-in",
              t.tone === "success" && "bg-leaf-500 text-white",
              t.tone === "error" && "bg-ink-900 text-white",
              t.tone === "info" && "bg-white text-ink-900 ring-1 ring-line",
            )}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
