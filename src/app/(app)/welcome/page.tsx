"use client";

import { Suspense } from "react";
import { WelcomeForm } from "@/components/auth/WelcomeForm";

/** 第一次登入：設定顯示名稱與頭像顏色（示範模式會直接導回） */
export default function WelcomePage() {
  return (
    <Suspense>
      <WelcomeForm />
    </Suspense>
  );
}
