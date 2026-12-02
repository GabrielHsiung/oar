"use client";

import { Camera, Copy, PartyPopper, Sailboat, Ticket } from "lucide-react";
import { RoomBanner } from "@/components/art";
import { Card, IconTile } from "@/components/ui/App";
import { PhotoPicker } from "@/components/ui/PhotoPicker";
import { useToast } from "@/components/ui/Toast";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Room } from "@/lib/types";
import { BigButton } from "./ui";

/** 伺服器還沒回傳邀請碼時的佔位（見 src/lib/store/live-sync.ts） */
const PENDING_CODE = "------";

/** 建立成功後：大字邀請碼＋複製＋進入房間 */
export function InviteResult({ room }: { room: Room }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const { name: roomName, inviteCode: code, id: roomId } = room;
  // 正式模式：邀請碼由伺服器產生，本地先放 "------"，重新讀取後會換成真的碼
  const pending = code === PENDING_CODE;

  const changeCover = (ref: string | null) => {
    const res = actions.updateRoomSettings(roomId, { coverPhoto: ref });
    if (!res.ok) toast(res.error, "error");
    else toast(ref ? "封面換成照片了" : "已改回插畫", "success");
  };

  const copy = async () => {
    try {
      if (!navigator.clipboard) throw new Error("no clipboard");
      await navigator.clipboard.writeText(code);
      toast("已複製邀請碼", "success");
    } catch {
      toast("無法自動複製，請手動記下邀請碼", "error");
    }
  };

  return (
    <div className="flex flex-col items-center pt-6 text-center">
      <Card className="w-full overflow-hidden p-0">
        <div className="relative">
          <RoomBanner room={room} className="h-40 rounded-none object-cover" />
          <span className="absolute top-3 left-3">
            <IconTile icon={PartyPopper} tone="leaf" solid size="md" className="shadow-[var(--shadow-float)]" />
          </span>
        </div>
        <div className="px-4 pt-4 pb-4">
          <h1 className="text-[24px] leading-tight font-bold text-ink-900">房間建好了</h1>
          <p className="mt-1 truncate text-[15px] text-ink-500">「{roomName}」準備出發</p>
          <CoverPhotoRow room={room} userId={state.currentUserId} pending={pending} onChange={changeCover} />
        </div>
      </Card>

      <Card className="mt-3 w-full">
        <p className="mb-3 flex items-center justify-center gap-1.5 text-[13px] font-medium text-ink-500">
          <Ticket size={16} className="text-sun-700" aria-hidden />
          邀請碼
        </p>
        {pending ? (
          <p className="flex h-16 items-center justify-center text-[15px] text-ink-500" aria-live="polite" aria-busy="true">
            產生中…
          </p>
        ) : (
          <div className="grid grid-cols-6 gap-2" role="img" aria-label={`邀請碼 ${code.split("").join(" ")}`}>
            {code.split("").map((ch, i) => (
              <span
                key={i}
                className="tabular flex aspect-[4/5] max-h-16 items-center justify-center rounded-2xl bg-sea-50 font-mono text-2xl font-bold text-sea-700"
                aria-hidden
              >
                {ch}
              </span>
            ))}
          </div>
        )}
        <BigButton variant="soft" icon={Copy} className="mt-4 w-full" onClick={copy} disabled={pending}>
          複製邀請碼
        </BigButton>
      </Card>

      <div className="mt-3 w-full">
        <BigButton href={`/r/${roomId}`} icon={Sailboat} className="w-full">
          進入房間
        </BigButton>
      </div>
      <p className="mt-3 text-[12px] text-ink-500">房間裡也找得到邀請碼</p>
    </div>
  );
}

/** 「換成照片」：房間建好、伺服器確認之後才能上傳（正式模式的 Storage 需要是成員） */
function CoverPhotoRow({
  room,
  userId,
  pending,
  onChange,
}: {
  room: Room;
  userId: string;
  pending: boolean;
  onChange: (ref: string | null) => void;
}) {
  return (
    <div className="mt-4 flex items-center gap-3 rounded-2xl bg-sand-50 p-3 text-left">
      {pending ? (
        <span className="inline-flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-2 border-dashed border-sand-300 text-ink-300" aria-hidden>
          <Camera size={24} />
        </span>
      ) : (
        <PhotoPicker value={room.coverPhoto} onChange={onChange} roomId={room.id} userId={userId} label="換照片" />
      )}
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-[15px] font-semibold text-ink-900">
          <Camera size={16} className="text-sea-500" aria-hidden />
          {room.coverPhoto ? "封面是你的照片" : "換成照片"}
        </p>
        <p className="text-[13px] leading-snug text-ink-500">
          {pending ? "房間同步中，稍等一下" : room.coverPhoto ? "點右上角 × 改回插畫" : "拍一張或從相簿選，當作房間封面"}
        </p>
      </div>
    </div>
  );
}
