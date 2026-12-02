"use client";

import { Mail } from "lucide-react";
import { useEffect, useState } from "react";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { ResetDemoButton } from "@/components/entry/ResetDemoButton";
import { Card, ListRow } from "@/components/ui/App";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/** 登入中的 Email（正式模式） */
function useSignedInEmail() {
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    let alive = true;
    void client.auth.getUser().then(({ data }) => {
      if (alive) setEmail(data.user?.email ?? null);
    });
    return () => {
      alive = false;
    };
  }, []);
  return email;
}

function LiveAccount() {
  const email = useSignedInEmail();
  return (
    <Card className="py-1">
      <ListRow icon={Mail} tone="sand" title={email ?? "…"} subtitle="登入帳號" className="min-h-14" />
      <div className="border-t border-line/70" />
      <SignOutButton />
    </Card>
  );
}

/** 帳號：正式模式顯示 Email＋登出；示範模式顯示重設示範資料 */
export function AccountSection() {
  if (isSupabaseConfigured) return <LiveAccount />;
  return (
    <Card className="py-1">
      <ResetDemoButton />
    </Card>
  );
}
