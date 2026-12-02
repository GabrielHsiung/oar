"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";
import { ListRow } from "@/components/ui/App";
import { useToast } from "@/components/ui/Toast";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

/** 登出（正式模式）：回到首頁 */
export function useSignOut() {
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

  return { signOut, busy };
}

/** 選單列裡的登出（放在 Sheet / Card 裡） */
export function SignOutButton() {
  const { signOut, busy } = useSignOut();
  return (
    <ListRow
      icon={LogOut}
      tone="coral"
      title={busy ? "登出中…" : "登出"}
      chevron={false}
      onClick={() => void signOut()}
      className="min-h-14"
    />
  );
}
