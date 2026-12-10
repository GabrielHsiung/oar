import { useState } from "react";
import { Redirect } from "expo-router";

/**
 * app.paipai.social://demo：示範建置（EXPO_PUBLIC_DEMO=1）裡回到全新的示範資料（自動化測試用）。
 * 一般建置：什麼都不做，直接回首頁。
 */
export default function DemoReset() {
  useState(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    if (process.env.EXPO_PUBLIC_DEMO === "1") (require("@/data/demo") as typeof import("@/data/demo")).demo.reset();
  });
  return <Redirect href="/" />;
}
