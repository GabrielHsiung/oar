"use client";

import { LogIn, Plus, Sailboat } from "lucide-react";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { ResetDemoButton } from "@/components/entry/ResetDemoButton";
import { RoomRow } from "@/components/entry/RoomRow";
import { Button } from "@/components/ui/Button";
import { Divider, EmptyState, Page, PrototypeBadge, Section } from "@/components/ui/Layout";
import { getMyRooms, getProfile } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/** B-3 我的房間：進行中與已完成的旅程 */
export default function RoomsPage() {
  const { state } = usePrototype();
  const rooms = getMyRooms(state);
  const active = rooms.filter((r) => r.status === "active");
  const ended = rooms.filter((r) => r.status === "ended");
  const me = getProfile(state, state.currentUserId);

  return (
    <Page className="pb-12">
      <header className="flex items-start justify-between gap-2 pt-4 pb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold">我的房間</h1>
            <PrototypeBadge />
          </div>
          {me && <p className="text-[13px] text-ink-500">{me.displayName}，今天也一起往前吧</p>}
        </div>
        {isSupabaseConfigured ? <SignOutButton /> : <ResetDemoButton />}
      </header>

      <div className="grid grid-cols-2 gap-3 py-2">
        <Button href="/rooms/new">
          <Plus size={18} aria-hidden />
          建立房間
        </Button>
        <Button href="/join" variant="secondary">
          <LogIn size={18} aria-hidden />
          加入房間
        </Button>
      </div>

      {rooms.length === 0 ? (
        <EmptyState
          icon={<Sailboat size={22} />}
          title="還沒有房間"
          body="建立一個房間邀請夥伴，或用邀請碼加入朋友的旅程。"
        />
      ) : (
        <>
          <Section title={`進行中的旅程（${active.length}）`}>
            {active.length ? (
              <ul className="divide-y divide-line">
                {active.map((r) => (
                  <RoomRow key={r.id} state={state} room={r} />
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-ink-500">目前沒有進行中的旅程。</p>
            )}
          </Section>

          {ended.length > 0 && (
            <>
              <Divider />
              <Section title="已完成的旅程">
                <ul className="divide-y divide-line">
                  {ended.map((r) => (
                    <RoomRow key={r.id} state={state} room={r} />
                  ))}
                </ul>
              </Section>
            </>
          )}
        </>
      )}
    </Page>
  );
}
