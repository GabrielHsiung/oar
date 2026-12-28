import { useState } from "react";
import { Redirect, useLocalSearchParams } from "expo-router";

/**
 * app.paipai.social://demo：示範建置（EXPO_PUBLIC_DEMO=1）裡回到全新的示範資料（自動化測試用）。
 * 一般建置：什麼都不做，直接回首頁。
 */
export default function DemoReset() {
  const { plus } = useLocalSearchParams<{ plus?: string }>();
  useState(() => {
    if (process.env.EXPO_PUBLIC_DEMO !== "1") return;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { demo } = require("@/data/demo") as typeof import("@/data/demo");
    demo.reset();
    // ?plus=1：測 Plus 帳號；?plus=0 或沒帶：免費帳號
    if (plus === "1") demo.setPlus(true);
  });
  return <Redirect href="/" />;
}
