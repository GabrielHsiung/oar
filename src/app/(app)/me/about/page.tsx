"use client";

import { FileText, Shield } from "lucide-react";
import { Mascot } from "@/components/brand/Mascot";
import { SettingsGroup, SettingsPage, SettingsRow } from "@/components/settings/Grouped";
import { APP_VERSION, appPlatform } from "@/lib/store/actions";
import { usePrototype } from "@/lib/store/prototype-store";

const PLATFORM_LABEL: Record<string, string> = { web: "網頁", ios: "iOS", android: "Android" };

/** 設定 › 關於拍拍：版本、隱私權政策、服務條款 */
export default function AboutPage() {
  const { mode } = usePrototype();
  const platform = appPlatform();
  return (
    <SettingsPage title="關於拍拍">
      <div className="mt-6 flex flex-col items-center text-center">
        <Mascot mood="wave" size={96} />
        <p className="mt-2 text-[20px] font-black text-ink-900">拍拍 Paipai</p>
        <p className="mt-0.5 text-[14px] text-ink-500">跟朋友一起，一步一步往前</p>
      </div>

      <SettingsGroup>
        <SettingsRow title="版本" value={APP_VERSION} />
        <SettingsRow title="平台" value={`${PLATFORM_LABEL[platform] ?? platform}${mode === "demo" ? "（示範模式）" : ""}`} />
      </SettingsGroup>

      <SettingsGroup title="條款">
        <SettingsRow icon={Shield} color="leaf" href="/legal/privacy" title="隱私權政策" />
        <SettingsRow icon={FileText} color="gray" href="/legal/terms" title="服務條款" />
      </SettingsGroup>

      <p className="mt-8 text-center text-[12px] leading-relaxed text-ink-300">© 2026 拍拍 Paipai</p>
    </SettingsPage>
  );
}
