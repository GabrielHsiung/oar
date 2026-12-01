"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

/** 右上角的登出按鈕（正式模式） */
export function SignOutButton() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const signOut = async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || busy) return;
    setBusy(true);
    const { error } = await supabase.auth.signOut();
    if (error) {
      setBusy(false);
      toast("登出失敗，請再試一次。", "error");
      return;
    }
    window.location.assign("/");
  };

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={busy}
      className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full px-2.5 text-[13px] text-ink-500 hover:bg-sand-100 focus-visible:outline-2 focus-visible:outline-sea-500 disabled:opacity-50"
    >
      <LogOut size={18} aria-hidden />
      {busy ? "登出中…" : "登出"}
    </button>
  );
}
