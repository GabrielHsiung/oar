"use client";

import { useEffect, useRef } from "react";
import { useToast } from "@/components/ui/Toast";
import { usePrototype } from "./prototype-store";

/**
 * 正式模式寫入／讀取失敗時顯示 toast（store 之後會自動重新讀取，以伺服器為準）。
 * 要掛在 <ToastProvider> 裡面（PrototypeProvider 在 ToastProvider 外層，store 本身拿不到 useToast）。
 * 示範模式只有 localStorage 滿了才會有 syncError。
 */
export function SyncErrorToast() {
  const { syncError } = usePrototype();
  const toast = useToast();
  const shown = useRef<number | null>(null);

  useEffect(() => {
    if (!syncError || shown.current === syncError.id) return;
    shown.current = syncError.id;
    toast(syncError.message, "error");
  }, [syncError, toast]);

  return null;
}
