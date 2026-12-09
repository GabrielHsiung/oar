"use client";

import { ChoiceRow, SettingsGroup, SettingsPage } from "@/components/settings/Grouped";
import { useLanguagePref, writeLanguagePref } from "@/components/settings/prefs";

/**
 * 設定 › 語言。拍拍目前只有繁體中文；不放還沒翻譯好的語言。
 * 「跟隨系統」先記在這台裝置，等其他語言推出就會跟著手機的語言切換。
 */
export default function LanguagePage() {
  const lang = useLanguagePref();
  return (
    <SettingsPage title="語言">
      <SettingsGroup footer="拍拍目前只有繁體中文。選「跟隨系統」的話，等其他語言推出，就會自動跟著手機的語言切換。">
        <ChoiceRow title="繁體中文" subtitle="台灣" selected={lang === "zh-TW"} onSelect={() => writeLanguagePref("zh-TW")} />
        <ChoiceRow title="跟隨系統" subtitle="現在一樣顯示繁體中文" selected={lang === "system"} onSelect={() => writeLanguagePref("system")} />
      </SettingsGroup>
    </SettingsPage>
  );
}
