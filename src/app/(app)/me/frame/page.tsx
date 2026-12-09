"use client";

import { FramePicker } from "@/components/frames/FramePicker";
import { SettingsPage } from "@/components/settings/Grouped";

/** 設定 › 外觀 › 我的相框（拍拍 Plus） */
export default function FramePage() {
  return (
    <SettingsPage title="我的相框">
      <FramePicker />
    </SettingsPage>
  );
}
