"use client";

import { Archive, ArchiveRestore, LogOut, Trash2, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BigButton } from "@/components/entry/ui";
import { Card, ListRow, SectionTitle } from "@/components/ui/App";
import { Input } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { isAdmin } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Room } from "@/lib/types";

/**
 * 房間設定最下面的「房間管理」：
 * 封存（所有人，只影響自己）／退出（非房主）／刪除房間（房主，危險區，要輸入房名確認）。
 */
export function RoomManage({ room }: { room: Room }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const router = useRouter();
  const [sheet, setSheet] = useState<"leave" | "delete" | null>(null);
  const [typed, setTyped] = useState("");

  const admin = isAdmin(state, room.id);
  const archived = Boolean(state.members.find((m) => m.roomId === room.id && m.userId === state.currentUserId)?.archivedAt);

  // 退出／刪除後要回到我的旅程：先預載，切頁比較快
  useEffect(() => {
    router.prefetch("/rooms");
  }, [router]);

  const close = () => {
    setSheet(null);
    setTyped("");
  };

  const toggleArchive = () => {
    const r = actions.archiveRoom(room.id, !archived);
    if (!r.ok) return toast(r.error, "error");
    if (archived) {
      toast("已取消封存，回到我的旅程了", "success");
      return;
    }
    toast("已封存，可以在「已封存」找回", "success");
    router.replace("/rooms");
  };

  // 先切回我的旅程再真的移除，避免房間頁閃一下「找不到這個房間」
  const leaveOrDelete = (kind: "leave" | "delete") => {
    if (kind === "leave" && admin) return toast("房主不能退出，可以封存或刪除房間。", "error");
    if (kind === "delete" && !admin) return toast("只有房主可以刪除房間。", "error");
    close();
    router.replace("/rooms");
    window.setTimeout(() => {
      const r = kind === "leave" ? actions.leaveRoom(room.id) : actions.deleteRoom(room.id);
      if (!r.ok) return toast(r.error, "error");
      toast(kind === "leave" ? `已退出「${room.name}」` : `已刪除「${room.name}」`, "success");
    }, 120);
  };

  const nameMatches = typed.trim() === room.name.trim();

  return (
    <>
      <SectionTitle>房間管理</SectionTitle>
      <Card className="py-1.5">
        <div className="divide-y divide-line">
          <ListRow
            icon={archived ? ArchiveRestore : Archive}
            tone="sand"
            title={archived ? "取消封存" : "封存這個房間"}
            subtitle={archived ? "放回我的旅程列表" : "從我的旅程收起來，只影響你自己"}
            onClick={toggleArchive}
            chevron={false}
            className="min-h-14"
          />
          {!admin && (
            <ListRow
              icon={LogOut}
              tone="coral"
              title="退出房間"
              subtitle="退出後就不能再進來這個房間"
              onClick={() => setSheet("leave")}
              className="min-h-14"
            />
          )}
        </div>
      </Card>
      <p className="mt-2 px-1 text-[13px] leading-relaxed text-ink-500">
        {archived
          ? "這個房間已封存，不會出現在我的旅程裡；紀錄都還在。"
          : "封存會把房間從我的旅程收起來，只影響你自己，紀錄都還在，隨時可以拿回來。"}
        {admin && "房主不能退出房間，不需要了可以封存或刪除。"}
      </p>

      {admin && (
        <div className="mt-6 rounded-3xl p-4 ring-1 ring-coral-100">
          <div className="flex items-center gap-2 text-coral-700">
            <TriangleAlert size={18} aria-hidden />
            <p className="text-[15px] font-semibold">危險區</p>
          </div>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink-500">
            刪除房間會把所有人在這裡的紀錄、日誌、照片都一起刪掉，而且不能復原。
          </p>
          <button
            type="button"
            onClick={() => setSheet("delete")}
            className="press mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white text-[15px] font-semibold text-coral-700 ring-1 ring-coral-100 focus-visible:outline-2 focus-visible:outline-coral-400"
          >
            <Trash2 size={18} aria-hidden />
            刪除房間
          </button>
        </div>
      )}

      <Sheet open={sheet === "leave"} onClose={close} title="退出這個房間？">
        <div className="space-y-2 text-[15px] leading-relaxed text-ink-700">
          <p>
            退出後你就看不到「<span className="font-semibold text-ink-900">{room.name}</span>」了，也不會再收到這裡的提醒與通知。
          </p>
          <p className="text-[13px] text-ink-500">你之前留下的紀錄和日誌會留在房間裡。想再回來，要請房主給你邀請碼重新加入。</p>
          <p className="text-[13px] text-ink-500">只是不想在列表看到？可以改用「封存」。</p>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <BigButton variant="soft" onClick={close}>
            取消
          </BigButton>
          <BigButton variant="danger" icon={LogOut} onClick={() => leaveOrDelete("leave")}>
            退出
          </BigButton>
        </div>
      </Sheet>

      <Sheet open={sheet === "delete"} onClose={close} title="刪除這個房間？">
        <div className="space-y-2 text-[15px] leading-relaxed text-ink-700">
          <p>
            <span className="font-semibold text-coral-700">所有成員</span>在這個房間的紀錄、日誌、照片、聊天都會被刪除，
            <span className="font-semibold text-coral-700">不能復原</span>。
          </p>
          <p className="text-[13px] text-ink-500">只是想收起來？可以改用「封存」，紀錄都會留著。</p>
        </div>
        <label htmlFor="confirm-room-name" className="mt-4 block text-sm font-medium text-ink-900">
          輸入房名「<span className="select-all">{room.name}</span>」確認
        </label>
        <Input
          id="confirm-room-name"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={room.name}
          autoComplete="off"
          className="mt-1.5"
        />
        <div className="mt-5 grid grid-cols-2 gap-3">
          <BigButton variant="soft" onClick={close}>
            取消
          </BigButton>
          <BigButton variant="danger" icon={Trash2} disabled={!nameMatches} onClick={() => leaveOrDelete("delete")}>
            刪除
          </BigButton>
        </div>
      </Sheet>
    </>
  );
}
