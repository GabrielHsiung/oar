"use client";

import { Archive, ArchiveRestore, ChevronDown, Clock, Compass, Plus, Sailboat, Ticket, Trophy, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Voyage } from "@/components/boat/Voyage";
import { usePublicRooms } from "@/components/explore/usePublicRooms";
import { RoomTile, TileAction } from "@/components/entry/RoomTile";
import { ActionTile, AppBar, Card, IconTile, Pill, SectionTitle } from "@/components/ui/App";
import { Page, PrototypeBadge } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";
import { formatRelative } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { getArchivedRooms, getMyRooms, getProfile, myJoinRequests } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Room } from "@/lib/types";

/** 標題下的小膠囊：加入（邀請碼）、找新夥伴（探索公開房間） */
function QuickChip({ href, icon: Icon, label, tone }: { href: string; icon: LucideIcon; label: string; tone: "sun" | "leaf" }) {
  return (
    <Link
      href={href}
      className={cn(
        "press inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-bold focus-visible:outline-2 focus-visible:outline-sea-500",
        tone === "sun" ? "bg-sun-100 text-sun-700" : "bg-leaf-50 text-leaf-600",
      )}
    >
      <Icon size={16} strokeWidth={2.4} aria-hidden />
      {label}
    </Link>
  );
}

/** 房間方塊的兩欄格子（間距 12px） */
function TileGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return <ul className={cn("stagger grid grid-cols-2 gap-3", className)}>{children}</ul>;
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
          <TileGrid>
            {rooms.map((r) => (
              <RoomTile
                key={r.id}
                state={state}
                room={r}
                dimmed
                action={<TileAction icon={ArchiveRestore} label={`取消封存「${r.name}」`} onClick={() => archive(r, false)} />}
              />
            ))}
          </TileGrid>
        </div>
      )}
    </div>
  );
}

/** B-3 旅程（v8）：兩欄方塊（像 PicPet）；右上「＋ 新房間」，標題下加入／找新夥伴；抵達了、申請、封存在下面 */
export default function RoomsPage() {
  const { state } = usePrototype();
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

  const startTiles = (
    <div className="grid grid-cols-3 gap-2.5">
      <ActionTile icon={Plus} tone="sea" label="建立" href="/rooms/new" />
      <ActionTile icon={Ticket} tone="sun" label="加入" href="/join" />
      <ActionTile icon={Compass} tone="leaf" label="探索" href="/explore" />
    </div>
  );

  return (
    <Page className="pb-8">
      <AppBar
        title="旅程"
        subtitle={
          <span className="inline-flex items-center gap-1.5">
            {me ? `嗨，${me.displayName}` : "拍拍"}
            <PrototypeBadge />
          </span>
        }
        actions={
          <Link
            href="/rooms/new"
            className="press bg-snap inline-flex h-11 items-center gap-1 rounded-full pr-4 pl-3 text-[15px] font-bold text-white shadow-[var(--shadow-card)] focus-visible:outline-2 focus-visible:outline-sea-500"
          >
            <Plus size={18} strokeWidth={2.6} aria-hidden />
            新房間
          </Link>
        }
      />

      {rooms.length === 0 ? (
        <>
          <div className="mt-2 overflow-hidden rounded-[1.75rem] bg-white shadow-[var(--shadow-card)]">
            <Voyage position={0} label="還沒有旅程" />
            <div className="flex items-center gap-2 px-4 py-3.5">
              <Sailboat size={20} className="text-sea-500" aria-hidden />
              <p className="text-[16px] font-bold text-ink-900">找幾個朋友，出發吧</p>
            </div>
          </div>
          <div className="mt-3">{startTiles}</div>
        </>
      ) : (
        <>
          <div className="mb-4 flex gap-2">
            <QuickChip href="/join" icon={Ticket} label="加入" tone="sun" />
            <QuickChip href="/explore" icon={Compass} label="找新夥伴" tone="leaf" />
          </div>

          {active.length ? (
            <TileGrid>
              {active.map((r) => (
                <RoomTile key={r.id} state={state} room={r} />
              ))}
            </TileGrid>
          ) : (
            <div className="mt-2">{startTiles}</div>
          )}

          {ended.length > 0 && (
            <>
              <SectionTitle action={<Pill icon={Trophy} tone="leaf" className="tabular">{ended.length}</Pill>}>抵達了</SectionTitle>
              <TileGrid>
                {ended.map((r) => (
                  <RoomTile
                    key={r.id}
                    state={state}
                    room={r}
                    dimmed
                    action={<TileAction icon={Archive} label={`封存「${r.name}」`} onClick={() => archive(r, true)} />}
                  />
                ))}
              </TileGrid>
            </>
          )}
        </>
      )}

      <MyJoinRequests />

      <ArchivedRooms />
    </Page>
  );
}
