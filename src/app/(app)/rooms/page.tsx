"use client";

import { Archive, ArchiveRestore, ChevronDown, Clock, Compass, Plus, Sailboat, Ticket, Trophy, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Children, useEffect, useState } from "react";
import { Voyage } from "@/components/boat/Voyage";
import { Mascot } from "@/components/brand/Mascot";
import { FunMotion } from "@/components/social/fun-motion";
import { usePublicRooms } from "@/components/explore/usePublicRooms";
import { RoomTile, TileAction } from "@/components/entry/RoomTile";
import { ActionTile, Card, IconTile, Pill, SectionTitle } from "@/components/ui/App";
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

/**
 * 拍立得牆：兩欄、右欄往下錯開，像隨手貼在牆上的照片（依序左右交錯放，閱讀順序不亂）。
 * 背景是很淡的點點格紙。
 */
function TileGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  const items = Children.toArray(children);
  const cols = [items.filter((_, i) => i % 2 === 0), items.filter((_, i) => i % 2 === 1)];
  return (
    <div
      className={cn(
        "-mx-2 grid grid-cols-2 items-start gap-x-4 rounded-[28px] px-3 pt-5 pb-4",
        "bg-[radial-gradient(var(--color-sand-300)_1px,transparent_1.2px)] bg-[size:16px_16px]",
        className,
      )}
    >
      {cols.map((col, c) =>
        col.length ? (
          <ul key={c} className={cn("stagger flex flex-col gap-7", c === 1 && "pt-9")}>
            {col}
          </ul>
        ) : null,
      )}
    </div>
  );
}

/** 標頭：小海豹揮手＋依時段打招呼 */
function Greeting({ name, running }: { name?: string; running: number }) {
  const h = new Date().getHours();
  const hello = h < 5 ? "夜深了" : h < 11 ? "早安" : h < 14 ? "午安" : h < 18 ? "午後好" : "晚安";
  const line = running > 0 ? `${running} 位夥伴計時中，一起衝！` : "今天也拍一張吧 📸";
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2.5">
      <span className="relative -ml-1 shrink-0">
        <span className="absolute inset-1 rounded-full bg-sun-100" aria-hidden />
        <Mascot mood="wave" size={56} className="relative" title="拍拍揮手" />
      </span>
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 truncate text-[13px] font-semibold text-ink-500">
          {hello}{name ? `，${name}` : ""}
          <PrototypeBadge />
        </p>
        <h1 className="text-[26px] leading-tight font-extrabold tracking-wide text-ink-900">旅程</h1>
        <p className="truncate text-[13px] text-ink-500">{line}</p>
      </div>
    </div>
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

/** B-3 旅程（v10）：拍立得牆（歪歪的、錯開的兩欄）；右上「＋ 新房間」，標題下加入／找新夥伴；抵達了、申請、封存在下面 */
export default function RoomsPage() {
  const { state } = usePrototype();
  const rooms = getMyRooms(state);
  const active = rooms.filter((r) => r.status === "active");
  const ended = rooms.filter((r) => r.status === "ended");
  const me = getProfile(state, state.currentUserId);
  const router = useRouter();
  const archive = useArchive();
  const runningCount = state.sessions.filter(
    (x) => x.status === "running" && x.userId !== state.currentUserId && active.some((r) => r.id === x.roomId),
  ).length;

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
      <FunMotion />
      <header className="flex items-center gap-2 pt-4 pb-3">
        <Greeting name={me?.displayName} running={runningCount} />
        <Link
          href="/rooms/new"
          className="press bg-snap inline-flex h-11 shrink-0 items-center gap-1 rounded-full pr-4 pl-3 text-[15px] font-bold text-white shadow-[var(--shadow-card)] focus-visible:outline-2 focus-visible:outline-sea-500"
        >
          <Plus size={18} strokeWidth={2.6} aria-hidden />
          新房間
        </Link>
      </header>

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
          <div className="mb-3 flex gap-2">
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
