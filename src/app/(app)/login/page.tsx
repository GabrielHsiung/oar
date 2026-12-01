"use client";

import { Suspense } from "react";
import { MagicLinkLogin } from "@/components/auth/MagicLinkLogin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { DemoLogin } from "./DemoLogin";

/** B-2 登入／註冊：正式模式寄 Email 登入連結＋驗證碼；示範模式直接進入。 */
export default function LoginPage() {
  if (!isSupabaseConfigured) return <DemoLogin />;
  return (
    <Suspense>
      <MagicLinkLogin />
    </Suspense>
  );
}
