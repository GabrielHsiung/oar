"use client";

import { MoreHorizontal, Plus, Sailboat, Ticket, Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Voyage } from "@/components/boat/Voyage";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { ResetDemoButton } from "@/components/entry/ResetDemoButton";
import { RoomRow } from "@/components/entry/RoomRow";
import { BestStreakCard } from "@/components/streak/BestStreakCard";
import { ProfileAvatar } from "@/components/ui/Avatar";
import { ActionTile, AppBar, Card, CircleButton, Pill, SectionTitle } from "@/components/ui/App";
import { Page, PrototypeBadge } from "@/components/ui/Layout";
import { Sheet } from "@/components/ui/Sheet";
import { getMyRooms, getProfile } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/** B-3 我的旅程：進行中與已完成的房間 */
export default function RoomsPage() {
  const { state } = usePrototype();
  const [menu, setMenu] = useState(false);
  const rooms = getMyRooms(state);
  const active = rooms.filter((r) => r.status === "active");
  const ended = rooms.filter((r) => r.status === "ended");
  const me = getProfile(state, state.currentUserId);
  const router = useRouter();

  // 桌面捷徑：/rooms?quick=timer → 正在計時的房間（或第一個進行中房間）的任務頁；quick=chat → 聊天
  const firstActive = active[0]?.id;
  const runningRoom = state.sessions.find((x) => x.userId === state.currentUserId)?.roomId;
  useEffect(() => {
    const quick = new URLSearchParams(window.location.search).get("quick");
    const target = runningRoom ?? firstActive;
    if (!quick || !target) return;
    router.replace(quick === "chat" ? `/r/${target}/chat` : `/r/${target}/tasks`);
  }, [firstActive, runningRoom, router]);

  return (
    <Page className="pb-12">
      <AppBar
        title="我的旅程"
        leading={
          <Link
            href="/me"
            aria-label="我的資料"
            title="我的資料"
            className="-ml-1 inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white shadow-[var(--shadow-card)] transition-transform active:scale-95"
          >
            <ProfileAvatar profile={me} size="md" />
          </Link>
        }
        subtitle={
          <span className="inline-flex items-center gap-1.5">
            {me ? `嗨，${me.displayName}` : "同航 OAR"}
            <PrototypeBadge />
          </span>
        }
        actions={
          <>
            <CircleButton icon={Ticket} label="加入房間" href="/join" />
            <CircleButton icon={Plus} label="建立房間" href="/rooms/new" tone="sea" />
            <CircleButton icon={MoreHorizontal} label="更多" onClick={() => setMenu(true)} />
          </>
        }
      />

      {rooms.length === 0 ? (
        <>
          <div className="mt-2 overflow-hidden rounded-3xl bg-white shadow-[var(--shadow-card)]">
            <Voyage position={0} label="還沒有旅程" />
            <div className="flex items-center gap-2 px-4 py-3.5">
              <Sailboat size={20} className="text-sea-500" aria-hidden />
              <p className="text-[15px] font-semibold text-ink-900">還沒有旅程，出發吧</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <ActionTile icon={Plus} tone="sea" label="建立房間" href="/rooms/new" />
            <ActionTile icon={Ticket} tone="sun" label="加入房間" href="/join" />
          </div>
        </>
      ) : (
        <>
          <div className="mt-2">
            <BestStreakCard />
          </div>
          <SectionTitle action={<Pill tone="sea" className="tabular">{active.length}</Pill>}>進行中</SectionTitle>
          {active.length ? (
            <ul className="space-y-3">
              {active.map((r) => (
                <RoomRow key={r.id} state={state} room={r} />
              ))}
            </ul>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <ActionTile icon={Plus} tone="sea" label="建立房間" href="/rooms/new" />
              <ActionTile icon={Ticket} tone="sun" label="加入房間" href="/join" />
            </div>
          )}

          {ended.length > 0 && (
            <>
              <SectionTitle action={<Pill icon={Trophy} tone="leaf" className="tabular">{ended.length}</Pill>}>已完成</SectionTitle>
              <ul className="space-y-3">
                {ended.map((r) => (
                  <RoomRow key={r.id} state={state} room={r} />
                ))}
              </ul>
            </>
          )}
        </>
      )}

      <Sheet open={menu} onClose={() => setMenu(false)} title="更多">
        <Card className="py-1">{isSupabaseConfigured ? <SignOutButton /> : <ResetDemoButton onDone={() => setMenu(false)} />}</Card>
      </Sheet>
    </Page>
  );
}
