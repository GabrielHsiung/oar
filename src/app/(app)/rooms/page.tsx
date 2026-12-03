"use client";

import { Archive, ArchiveRestore, ChevronDown, ChevronRight, Clock, Compass, MoreHorizontal, Plus, Sailboat, Ticket, Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Voyage } from "@/components/boat/Voyage";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { ResetDemoButton } from "@/components/entry/ResetDemoButton";
import { usePublicRooms } from "@/components/explore/usePublicRooms";
import { RoomRow, RoomRowAction } from "@/components/entry/RoomRow";
import { BestStreakCard } from "@/components/streak/BestStreakCard";
import { ProfileAvatar } from "@/components/ui/Avatar";
import { ActionTile, AppBar, Card, CircleButton, IconTile, Pill, SectionTitle } from "@/components/ui/App";
import { Page, PrototypeBadge } from "@/components/ui/Layout";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { formatRelative } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { getArchivedRooms, getMyRooms, getProfile, myJoinRequests } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Room } from "@/lib/types";

/** 探索公開房間的入口卡 */
function ExploreEntry() {
  return (
    <Link
      href="/explore"
      className="press anim-in mt-6 flex min-h-16 items-center gap-3 rounded-3xl bg-white p-3 pr-2 shadow-[var(--shadow-card)] focus-visible:outline-2 focus-visible:outline-sea-500"
    >
      <IconTile icon={Compass} tone="leaf" />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold text-ink-900">探索公開房間</span>
        <span className="block truncate text-[13px] text-ink-500">找到一起前進的夥伴，申請加入</span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-ink-300" aria-hidden />
    </Link>
  );
}

/** 我的申請（還在等房主核可的）；房名從公開房間清單拿（非成員的房間不在 state.rooms 裡） */
function MyJoinRequests() {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const pending = myJoinRequests(state).filter((j) => j.status === "pending");
  const { rooms } = usePublicRooms(pending.length > 0);
  if (!pending.length) return null;

  const nameOf = (roomId: string) =>
    rooms?.find((r) => r.id === roomId)?.name ?? state.rooms.find((r) => r.id === roomId)?.name ?? (rooms ? "公開房間" : "載入中…");

  const cancel = (id: string) => {
    const r = actions.cancelJoinRequest(id);
    if (!r.ok) return toast(r.error, "error");
    toast("已取消申請");
  };

  return (
    <>
      <SectionTitle action={<Pill icon={Clock} tone="sun" className="tabular">{pending.length}</Pill>}>我的申請</SectionTitle>
      <Card className="py-1.5">
        <ul className="divide-y divide-line">
          {pending.map((j) => (
            <li key={j.id} className="flex min-h-14 items-center gap-3 py-2">
              <Link href={`/explore?room=${encodeURIComponent(j.roomId)}`} className="press-row flex min-w-0 flex-1 items-center gap-3">
                <IconTile icon={Clock} tone="sun" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-ink-900">{nameOf(j.roomId)}</span>
                  <span className="block truncate text-[13px] text-ink-500">等房主核可・{formatRelative(j.createdAt)}送出</span>
                </span>
              </Link>
              <button
                type="button"
                onClick={() => cancel(j.id)}
                className="press h-11 shrink-0 rounded-full bg-sand-100 px-4 text-[14px] font-semibold text-ink-700"
              >
                取消
              </button>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

/** 封存／取消封存（只影響我的列表）；成功給提示 */
function useArchive() {
  const { actions } = usePrototype();
  const toast = useToast();
  return (room: Room, archived: boolean) => {
    const r = actions.archiveRoom(room.id, archived);
    if (!r.ok) return toast(r.error, "error");
    toast(archived ? `已封存「${room.name}」，可以在最下面找回` : `「${room.name}」回到我的旅程了`, "success");
  };
}

/** 最下面收合的「已封存（n）」：淡一點的房間卡＋取消封存 */
function ArchivedRooms() {
  const { state } = usePrototype();
  const archive = useArchive();
  const [open, setOpen] = useState(false);
  const rooms = getArchivedRooms(state);
  if (!rooms.length) return null;

  return (
    <div className="mt-8">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="archived-rooms"
        className="press-row flex min-h-12 w-full items-center gap-2 px-1 text-left"
      >
        <Archive size={18} className="shrink-0 text-ink-300" aria-hidden />
        <span className="flex-1 text-[15px] font-semibold text-ink-500">
          已封存<span className="tabular">（{rooms.length}）</span>
        </span>
        <ChevronDown size={18} className={cn("shrink-0 text-ink-300 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div id="archived-rooms" className="anim-in">
          <p className="mb-3 px-1 text-[13px] text-ink-500">只從你的列表收起來，紀錄都還在。</p>
          <ul className="space-y-3">
            {rooms.map((r) => (
              <RoomRow
                key={r.id}
                state={state}
                room={r}
                dimmed
                action={
                  <RoomRowAction
                    icon={ArchiveRestore}
                    label="取消封存"
                    ariaLabel={`取消封存「${r.name}」`}
                    tone="sea"
                    onClick={() => archive(r, false)}
                  />
                }
              />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** B-3 我的旅程：進行中與已完成的房間 */
export default function RoomsPage() {
  const { state } = usePrototype();
  const [menu, setMenu] = useState(false);
  const rooms = getMyRooms(state);
  const active = rooms.filter((r) => r.status === "active");
  const ended = rooms.filter((r) => r.status === "ended");
  const me = getProfile(state, state.currentUserId);
  const router = useRouter();
  const archive = useArchive();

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
          <div className="mt-3 grid grid-cols-3 gap-2.5">
            <ActionTile icon={Plus} tone="sea" label="建立房間" href="/rooms/new" />
            <ActionTile icon={Ticket} tone="sun" label="加入房間" href="/join" />
            <ActionTile icon={Compass} tone="leaf" label="探索公開房間" href="/explore" />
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
            <div className="grid grid-cols-3 gap-2.5">
              <ActionTile icon={Plus} tone="sea" label="建立房間" href="/rooms/new" />
              <ActionTile icon={Ticket} tone="sun" label="加入房間" href="/join" />
              <ActionTile icon={Compass} tone="leaf" label="探索公開房間" href="/explore" />
            </div>
          )}

          {ended.length > 0 && (
            <>
              <SectionTitle action={<Pill icon={Trophy} tone="leaf" className="tabular">{ended.length}</Pill>}>已完成</SectionTitle>
              <ul className="space-y-3">
                {ended.map((r) => (
                  <RoomRow
                    key={r.id}
                    state={state}
                    room={r}
                    actionAt="title"
                    action={<RoomRowAction icon={Archive} label="封存" iconOnly ariaLabel={`封存「${r.name}」`} onClick={() => archive(r, true)} />}
                  />
                ))}
              </ul>
            </>
          )}

          {active.length > 0 && <ExploreEntry />}
        </>
      )}

      <MyJoinRequests />

      <ArchivedRooms />

      <Sheet open={menu} onClose={() => setMenu(false)} title="更多">
        <Card className="py-1">{isSupabaseConfigured ? <SignOutButton /> : <ResetDemoButton onDone={() => setMenu(false)} />}</Card>
      </Sheet>
    </Page>
  );
}
