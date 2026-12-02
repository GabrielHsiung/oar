"use client";

import { AccountSection } from "@/components/profile/AccountSection";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { PushSettings } from "@/components/settings/PushSettings";
import { AppBar, SectionTitle } from "@/components/ui/App";
import { Page } from "@/components/ui/Layout";
import { getProfile } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";

/** 我的資料：頭像、名字、自我介紹、頭像顏色、這台裝置的推播、帳號 */
export default function MePage() {
  const { state } = usePrototype();
  const me = getProfile(state, state.currentUserId);

  return (
    <Page className="pb-12">
      <AppBar title="我的資料" backHref="/rooms" />

      {me ? (
        <ProfileForm key={me.id} profile={me} />
      ) : (
        <div className="space-y-3 pt-2" aria-hidden>
          <div className="mx-auto h-28 w-28 animate-pulse rounded-full bg-sand-200" />
          <div className="h-32 animate-pulse rounded-3xl bg-white shadow-[var(--shadow-card)]" />
        </div>
      )}

      <SectionTitle>通知</SectionTitle>
      <PushSettings />

      <SectionTitle>帳號</SectionTitle>
      <AccountSection />
    </Page>
  );
}
