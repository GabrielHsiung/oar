"use client";

import { AccountSection } from "@/components/profile/AccountSection";
import { PlusEntryRow } from "@/components/plus/PlusEntryRow";
import { NudgeSettings } from "@/components/profile/NudgeSettings";
import { ProfileHeader } from "@/components/profile/ProfileHeader";
import { PushSettings } from "@/components/settings/PushSettings";
import { SectionTitle } from "@/components/ui/App";
import { Page, PrototypeBadge } from "@/components/ui/Layout";
import { getProfile } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";

/** 我（v8）：大頭像、名字、一句話、小統計；編輯在面板裡；設定放下面 */
export default function MePage() {
  const { state } = usePrototype();
  const me = getProfile(state, state.currentUserId);

  return (
    <Page className="pb-8">
      <div className="flex justify-end pt-4">
        <PrototypeBadge />
      </div>

      {me ? (
        <ProfileHeader key={me.id} profile={me} />
      ) : (
        <div className="flex flex-col items-center gap-3 pt-6" aria-hidden>
          <div className="h-28 w-28 animate-pulse rounded-full bg-sand-200" />
          <div className="h-7 w-32 animate-pulse rounded-full bg-sand-200" />
          <div className="h-11 w-64 animate-pulse rounded-full bg-sand-100" />
        </div>
      )}

      <div className="mt-6">
        <PlusEntryRow />
      </div>

      <SectionTitle>通知</SectionTitle>
      <PushSettings />
      {me && (
        <div className="mt-3">
          <NudgeSettings profile={me} />
        </div>
      )}

      <SectionTitle>帳號</SectionTitle>
      <AccountSection />
    </Page>
  );
}
