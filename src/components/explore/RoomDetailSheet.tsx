"use client";

import { CalendarDays, CheckCircle2, Compass, Crown, Heart, Send, Sparkles, Target, Users, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Mascot } from "@/components/brand/Mascot";
import { PlusBadge } from "@/components/plus/PlusBadge";
import { isRoomLimitError } from "@/components/plus/RoomLimitSheet";
import { usePlan } from "@/components/plus/usePlan";
import { CoverArt } from "@/components/art";
import { GOAL_TYPE_LABEL } from "@/components/home/labels";
import { IconTile } from "@/components/ui/App";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { formatNumber } from "@/lib/format";
import { usePrototype } from "@/lib/store/prototype-store";
import type { PublicRoom } from "@/lib/types";
import { GOAL_TYPE_ICON, countdownText, exploreStatus, periodText } from "./meta";
import { StatusPill } from "./PublicRoomCard";

const MAX_MESSAGE = 300;

/** 目標的一句話 */
function goalText(r: PublicRoom): string {
  if (r.goalMode === "none") return "各自前進，不設共同目標";
  if (r.goalMode === "individual") return `各自設定每天的${GOAL_TYPE_LABEL[r.goalType]}`;
  if (r.goalType === "checklist") return `一起完成 ${formatNumber(r.goalTarget)} 個里程碑`;
  if (r.goalMode === "per_member") return `每人 ${formatNumber(r.goalTarget)} ${r.goalUnit}`;
  return `一起累積 ${formatNumber(r.goalTarget)} ${r.goalUnit}`;
}

function Fact({ icon: Icon, children }: { icon: typeof Users; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-[14px] text-ink-700">
      <Icon size={18} className="shrink-0 text-ink-300" aria-hidden />
      <span className="tabular min-w-0">{children}</span>
    </div>
  );
}

/** 找到我在這個房間的待審核申請 id（取消申請用） */
function usePendingRequestId(roomId: string | undefined) {
  const { state } = usePrototype();
  if (!roomId) return null;
  return state.joinRequests.find((j) => j.roomId === roomId && j.userId === state.currentUserId && j.status === "pending")?.id ?? null;
}

/** 申請／取消申請的表單區（依狀態切換） */
function JoinArea({ room, onChanged }: { room: PublicRoom; onChanged: () => void }) {
  const { actions } = usePrototype();
  const toast = useToast();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 送出後到清單重新抓好之前，先顯示「已送出」
  const [sent, setSent] = useState(false);
  const requestId = usePendingRequestId(room.id);
  const { rooms } = usePlan();
  const [limitHit, setLimitHit] = useState(false);
  const real = exploreStatus(room);
  const status = sent && (real === "open" || real === "rejected") ? "pending" : real;

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await actions.requestJoin(room.id, message.trim().slice(0, MAX_MESSAGE));
      if (!r.ok) {
        if (isRoomLimitError(r.error)) {
          setLimitHit(true);
          return;
        }
        setError(r.error);
        toast(r.error, "error");
        return;
      }
      setMessage("");
      setSent(true);
      toast("已送出申請", "success");
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  const cancel = () => {
    if (!requestId) {
      setError("找不到這個申請，請重新整理後再試。");
      return;
    }
    const r = actions.cancelJoinRequest(requestId);
    if (!r.ok) {
      setError(r.error);
      toast(r.error, "error");
      return;
    }
    setError(null);
    setSent(false);
    toast("已取消申請");
    onChanged();
  };

  if (status === "member") {
    return (
      <div className="rounded-3xl bg-leaf-100 p-4 text-center">
        <CheckCircle2 size={28} className="mx-auto text-leaf-600" aria-hidden />
        <p className="mt-1.5 text-[15px] font-semibold text-leaf-600">你已經是成員了</p>
        <Button href={`/r/${room.id}`} variant="success" block size="lg" className="mt-3 rounded-2xl">
          進入房間
        </Button>
      </div>
    );
  }

  if (status === "pending") {
    return (
      <div className="rounded-3xl bg-sun-100 p-4 text-center">
        <Send size={26} className="mx-auto text-sun-700" aria-hidden />
        <p className="mt-1.5 text-[15px] font-semibold text-sun-700">已送出，等房主核可</p>
        <p className="mt-0.5 text-[13px] text-ink-500">房主核可後會通知你，也會直接出現在「我的旅程」</p>
        {error && (
          <p className="mt-2 text-[13px] text-coral-700" role="alert">
            {error}
          </p>
        )}
        <Button variant="secondary" block size="lg" onClick={cancel} className="mt-3 rounded-2xl">
          <X size={18} aria-hidden />
          取消申請
        </Button>
      </div>
    );
  }

  if (status === "full") {
    return (
      <div className="rounded-3xl bg-sand-100 p-4 text-center">
        <Users size={26} className="mx-auto text-ink-500" aria-hidden />
        <p className="mt-1.5 text-[15px] font-semibold text-ink-700">這個房間已經滿員了</p>
        <p className="mt-0.5 text-[13px] text-ink-500">有空位時再來看看，或找找其他房間</p>
      </div>
    );
  }

  // 同時進行的旅程已滿：先說明，不讓人填完才被擋
  if (!rooms.ok || limitHit) {
    return (
      <div className="rounded-3xl bg-white p-4 text-center shadow-[var(--shadow-card)]">
        <Mascot mood="wow" size={72} className="mx-auto" />
        <p className="mt-1 flex items-center justify-center gap-1.5 text-[15px] font-bold text-ink-900">
          同時進行的旅程滿了 <PlusBadge />
        </p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-ink-700">
          免費版可以同時參加 {rooms.max} 個進行中的旅程，你現在有 {rooms.used} 個。結束、退出一個，或升級 Plus。
        </p>
        <div className="mt-4 flex gap-2.5">
          <Link href="/rooms" className="press inline-flex h-12 flex-1 items-center justify-center rounded-2xl bg-sand-100 text-[15px] font-bold text-ink-700">
            看看我的旅程
          </Link>
          <Link
            href="/plus"
            className="press inline-flex h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-ink-900 text-[15px] font-bold text-white"
          >
            <Sparkles size={16} className="text-sun-400" aria-hidden />
            了解 Plus
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-3xl bg-white p-4 shadow-[var(--shadow-card)]">
      {status === "rejected" && (
        <p className="mb-3 rounded-2xl bg-coral-100 px-3 py-2 text-[13px] text-coral-700">上次的申請沒有通過，可以再說說你的想法、重新申請。</p>
      )}
      <label htmlFor="join-message" className="block text-[15px] font-semibold text-ink-900">
        想跟房主說的話 <span className="text-[13px] font-normal text-ink-500">（選填）</span>
      </label>
      <Textarea
        id="join-message"
        value={message}
        maxLength={MAX_MESSAGE}
        rows={3}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="例如：我也想養成晨讀習慣，會每天打卡！"
        className="mt-2"
      />
      <p className="tabular mt-1 text-right text-[12px] text-ink-500">
        {message.length}/{MAX_MESSAGE}
      </p>
      {error && (
        <p className="mt-1 text-[13px] text-coral-700" role="alert">
          {error}
        </p>
      )}
      <Button block size="lg" onClick={submit} disabled={busy} className="mt-2 rounded-2xl">
        <Send size={18} aria-hidden />
        {busy ? "送出中…" : status === "rejected" ? "重新申請" : "申請加入"}
      </Button>
      <p className="mt-2 text-center text-[12px] text-ink-500">房主核可後就會加入；你也可以隨時取消申請</p>
    </div>
  );
}

/** 公開房間詳情：使命、初衷、目標與申請加入 */
export function RoomDetailSheet({
  room,
  open,
  onClose,
  onChanged,
}: {
  room: PublicRoom | null;
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const GoalIcon = room ? GOAL_TYPE_ICON[room.goalType] : Compass;
  return (
    <Sheet open={open} onClose={onClose} title={room?.name ?? "房間"}>
      {room && (
        <div className="space-y-4">
          <div className="relative">
            <CoverArt cover={room.cover} className="h-32 w-full" />
            <StatusPill status={exploreStatus(room)} className="absolute top-3 right-3 shadow-sm" />
          </div>
          {room.description && <p className="text-[15px] leading-relaxed text-ink-700">{room.description}</p>}

          <div className="grid grid-cols-1 gap-2 rounded-3xl bg-white p-4 shadow-[var(--shadow-card)]">
            <Fact icon={Users}>
              {room.memberCount}/{room.memberLimit} 人
            </Fact>
            <Fact icon={CalendarDays}>
              {periodText(room)}・{countdownText(room)}
            </Fact>
            <Fact icon={GoalIcon}>{goalText(room)}</Fact>
            {room.ownerName && <Fact icon={Crown}>房主：{room.ownerName}</Fact>}
          </div>

          {room.mission && (
            <div className="flex gap-3">
              <IconTile icon={Target} tone="sea" size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-ink-500">我們想一起完成</p>
                <p className="mt-0.5 text-[15px] leading-relaxed whitespace-pre-line text-ink-900">{room.mission}</p>
              </div>
            </div>
          )}
          {room.motivation && (
            <div className="flex gap-3">
              <IconTile icon={Heart} tone="coral" size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-ink-500">出發的初衷</p>
                <p className="mt-0.5 text-[15px] leading-relaxed whitespace-pre-line text-ink-900">{room.motivation}</p>
              </div>
            </div>
          )}

          <JoinArea key={room.id} room={room} onChanged={onChanged} />
        </div>
      )}
    </Sheet>
  );
}
