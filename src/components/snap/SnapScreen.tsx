"use client";

import { Logo } from "@/components/brand/Mascot";

/* eslint-disable @next/next/no-img-element -- 拍好的照片是 object URL／data URL，不適合 next/image */
import {
  ChevronDown,
  ImageIcon,
  Minus,
  Plus,
  RefreshCcw,
  Send,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { SnapFeed } from "@/components/feed/SnapFeed";
import { FriendsStrip } from "@/components/friends/FriendsStrip";
import { useFriends } from "@/components/friends/useFriends";
import { useToast } from "@/components/ui/Toast";
import { celebrate } from "@/lib/celebrate";
import { cn } from "@/lib/cn";
import { todayKey } from "@/lib/dates";
import { formatMinutes } from "@/lib/format";
import { uploadPhoto, usePhotoUrl } from "@/lib/photos";
import {
  getProfile,
  getRoom,
  getTask,
  mySession,
  personalTarget,
  sessionElapsedSeconds,
  taskDayProgress,
} from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Task, TaskSession } from "@/lib/types";
import { snapFromFile, snapFromVideo } from "./capture";
import {
  activeRooms,
  defaultTaskFor,
  type Dest,
  MODE_LABEL,
  modeFor,
  readStoredDest,
  resolveDest,
  type SnapMode,
  storeDest,
} from "./destination";
import { DestinationSheet } from "./DestinationSheet";
import { RoomBubble } from "./RoomBubble";
import { useCamera } from "./useCamera";
import "./snap.css";

const CAPTION_MAX = 40;

/** 每個模式的顏色：快門外圈／送出按鈕 */
const MODE_TONE: Record<SnapMode, { ring: string; fill: string }> = {
  depart: { ring: "border-sun-400", fill: "bg-sun-400" },
  arrive: { ring: "border-coral-400", fill: "bg-coral-400" },
  checkin: { ring: "border-leaf-500", fill: "bg-leaf-500" },
  share: { ring: "border-sea-400", fill: "bg-sea-500" },
};

const PLACEHOLDER: Record<SnapMode, string> = {
  depart: "出發前說一句…",
  arrive: "抵達了，說一句…",
  checkin: "說一句話…",
  share: "說一句話…",
};

function greeting(d = new Date()) {
  const h = d.getHours();
  if (h < 5) return "還沒睡呀";
  if (h < 11) return "早安";
  if (h < 14) return "午安";
  if (h < 18) return "午後好";
  return "晚安";
}

/** mm:ss，超過一小時 h:mm:ss */
function formatElapsed(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (v: number) => String(v).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
}

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

export function SnapScreen() {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const me = getProfile(state, state.currentUserId);
  const rooms = activeRooms(state);
  const session = mySession(state);

  const [picked, setPicked] = useState<Dest | null>(() => readStoredDest());
  const dest = resolveDest(state, picked, session);
  const room = dest ? getRoom(state, dest.roomId) : undefined;
  const task = dest?.taskId ? getTask(state, dest.taskId) : undefined;
  const mode = modeFor(task, session);

  const [shot, setShot] = useState<{ file: File; url: string } | null>(null);
  const [caption, setCaption] = useState("");
  const [amount, setAmount] = useState(1);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);

  const cam = useCamera(rooms.length > 0);
  const galleryRef = useRef<HTMLInputElement>(null);
  const captureRef = useRef<HTMLInputElement>(null);

  // 拍好的照片 object URL 用完就釋放
  useEffect(() => {
    if (!shot) return;
    return () => URL.revokeObjectURL(shot.url);
  }, [shot]);

  const choose = (d: Dest) => {
    setPicked(d);
    storeDest(d);
  };

  const pickRoom = (roomId: string) => {
    if (session) {
      if (roomId !== session.roomId)
        toast("先拍一張抵達照，再換房間喔", "info");
      return;
    }
    if (roomId === dest?.roomId) {
      setSheetOpen(true);
      return;
    }
    choose({ roomId, taskId: defaultTaskFor(state, roomId) });
  };

  // 往下滑看照片串時，快門收回成底部導覽的相機鍵；回到上面再浮起來
  const [docked, setDocked] = useState(false);
  useEffect(() => {
    const onScroll = () => setDocked(window.scrollY > 160);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const hasFriends = useFriends().friends.length > 0;

  const reset = () => {
    setShot(null);
    setCaption("");
    setAmount(1);
  };

  const takeFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const f = await snapFromFile(file);
      setShot({ file: f, url: URL.createObjectURL(f) });
    } catch (e) {
      toast(e instanceof Error ? e.message : "讀不到這張照片", "error");
    }
  };

  const shoot = async () => {
    const video = cam.videoRef.current;
    if (cam.status !== "live" || !video) {
      captureRef.current?.click();
      return;
    }
    setFlash((n) => n + 1);
    navigator.vibrate?.(12);
    try {
      const f = await snapFromVideo(video, cam.mirror);
      setShot({ file: f, url: URL.createObjectURL(f) });
    } catch (e) {
      toast(e instanceof Error ? e.message : "拍照失敗，再試一次", "error");
    }
  };

  const send = async () => {
    if (!shot || !dest || busy) return;
    setBusy(true);
    try {
      const photo = await uploadPhoto(
        shot.file,
        dest.roomId,
        state.currentUserId
      );
      const note = caption.trim().slice(0, CAPTION_MAX);
      const shareToRoom = (taskId: string | null) =>
        actions.saveJournal({
          roomId: dest.roomId,
          entryDate: todayKey(),
          content: note || "📷",
          visibility: "room",
          photo,
          taskId,
        });

      if (mode === "arrive") {
        const res = actions.finishTimer({ photo, note });
        if (!res.ok) {
          toast(
            res.error.startsWith("不到 1 分鐘")
              ? `才剛出發呢～${res.error}`
              : res.error,
            "info"
          );
          reset();
          return;
        }
        celebrate("big", `抵達！這趟 ${formatMinutes(res.minutes ?? 0)} 🎉`);
        reset();
        return;
      }

      if (mode === "depart" && task) {
        const res = actions.startTimer(dest.roomId, task.id, { photo, note });
        if (!res.ok) return toast(res.error, "error");
        celebrate("small", `出發！${task.title} 開始計時`);
        reset();
        return;
      }

      if (mode === "checkin" && task) {
        const res = checkIn(task, photo, note, shareToRoom);
        if (!res.ok) return toast(res.error, "error");
        celebrate("small", res.message);
        reset();
        return;
      }

      const res = shareToRoom(null);
      if (!res.ok) return toast(res.error, "error");
      toast("分享出去了 ✨", "success");
      reset();
    } catch (e) {
      toast(e instanceof Error ? e.message : "照片上傳失敗，再試一次", "error");
    } finally {
      setBusy(false);
    }
  };

  /** 非時間型任務的打卡 */
  const checkIn = (
    t: Task,
    photo: string,
    note: string,
    shareToRoom: (taskId: string | null) => { ok: boolean; error?: string }
  ): { ok: true; message: string } | { ok: false; error: string } => {
    const ok = (message: string) => ({ ok: true as const, message });
    const bad = (r: { ok: boolean; error?: string }) => ({
      ok: false as const,
      error: r.error ?? "沒有成功，再試一次",
    });
    if (t.trackingType === "checklist") {
      const r = shareToRoom(t.id);
      return r.ok ? ok("照片打卡完成！") : bad(r);
    }
    const base = {
      roomId: dest!.roomId,
      taskId: t.id,
      note,
      photo,
      source: "input" as const,
    };
    if (t.simpleCheck) {
      // 今天已經勾過：不重複算，照片當作分享
      if (taskDayProgress(state, t, state.currentUserId).done) {
        const r = shareToRoom(t.id);
        return r.ok ? ok("今天已經打過卡，這張分享給大家了") : bad(r);
      }
      const r = actions.addRecord({
        ...base,
        value: Math.max(1, personalTarget(state, t, state.currentUserId)),
      });
      return r.ok ? ok(`${t.title}，打卡完成！`) : bad(r);
    }
    const value = t.trackingType === "free" ? 1 : amount;
    const r = actions.addRecord({ ...base, value });
    return r.ok
      ? ok(
          t.trackingType === "free"
            ? "打卡完成！"
            : `+${value} ${t.unit}，打卡完成！`
        )
      : bad(r);
  };

  /* ───────── 沒有房間 ───────── */
  if (!rooms.length || !dest || !room) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-4 pb-28">
        <Header name={me?.displayName ?? ""} />
        <div className="mt-4 flex aspect-square w-full flex-col items-center justify-center rounded-[36px] bg-sun-100 px-8 text-center">
          <div className="snap-breathe text-[64px] leading-none" aria-hidden>
            📸
          </div>
          <p className="mt-5 text-[20px] font-bold text-ink-900">
            找個夥伴一起出發吧
          </p>
          <p className="mt-1.5 text-[14px] text-ink-500">
            有了房間，就能拍照打卡、看大家的瞬間
          </p>
          <div className="mt-6 flex w-full flex-col gap-2.5">
            <Link
              href="/rooms/new"
              className="snap-press flex h-12 items-center justify-center rounded-full bg-ink-900 text-[15px] font-semibold text-white"
            >
              建一個房間
            </Link>
            <Link
              href="/join"
              className="snap-press flex h-12 items-center justify-center rounded-full bg-white text-[15px] font-semibold text-ink-900 ring-1 ring-line"
            >
              我有邀請碼
            </Link>
            <Link
              href="/explore"
              className="mt-1 text-[13px] text-ink-500 underline-offset-4 hover:underline"
            >
              逛逛公開房間
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const tone = MODE_TONE[mode];
  const destLabel = session
    ? `計時中 · ${task?.title ?? "任務"}`
    : `${room.name} · ${task?.title ?? "只是分享"}`;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-3 pb-32">
      <Header name={me?.displayName ?? ""} />

      {/* 朋友現在：限時動態 */}
      <FriendsStrip className="mt-1" />

      {/* 我的房間泡泡 */}
      <div
        className="-mx-4 mt-2 flex gap-1.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none]"
        aria-label="我的房間"
      >
        {rooms.map((r) => (
          <RoomBubble
            key={r.id}
            room={r}
            active={r.id === dest.roomId}
            live={session?.roomId === r.id}
            onClick={() => pickRoom(r.id)}
          />
        ))}
        <Link
          href="/rooms"
          className="snap-press flex w-[60px] shrink-0 flex-col items-center gap-1"
          aria-label="所有旅程"
        >
          <span className="p-[3px]">
            <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-dashed border-ink-300 text-ink-500">
              <Plus size={20} />
            </span>
          </span>
          <span className="text-[11px] text-ink-500">更多</span>
        </Link>
      </div>

      {/* 目的地 */}
      <div className="mt-1 flex justify-center">
        <button
          type="button"
          onClick={() =>
            session ? toast("抵達之後就能換任務囉", "info") : setSheetOpen(true)
          }
          className="snap-press flex h-9 max-w-full items-center gap-1.5 rounded-full bg-white px-4 text-[14px] font-medium text-ink-700 shadow-card"
          aria-label={`記到：${destLabel}，點一下更換`}
        >
          <span aria-hidden>{session ? "⏱️" : "📍"}</span>
          <span className="truncate">{destLabel}</span>
          {!session && (
            <ChevronDown size={16} className="shrink-0 text-ink-500" />
          )}
        </button>
      </div>

      {/* 方框相機 */}
      <div
        className="relative mx-auto mt-3 aspect-square w-full overflow-hidden rounded-[36px] bg-ink-900 shadow-float"
        /* 方框大小跟著螢幕高度縮：上面的房間列＋下面浮起來的快門都要一眼看得到 */
        style={{
          maxWidth: `max(15rem, calc(100dvh - var(--app-nav-h) - ${
            hasFriends ? 26 : 19.5
          }rem))`,
        }}
      >
        <video
          ref={cam.videoRef}
          playsInline
          muted
          autoPlay
          aria-label="相機畫面"
          className={cn(
            "absolute inset-0 h-full w-full object-cover transition-opacity duration-300",
            cam.mirror && "-scale-x-100",
            cam.status === "live" && !shot ? "opacity-100" : "opacity-0"
          )}
        />

        {!shot && cam.status === "starting" && (
          <div className="absolute inset-0 flex items-center justify-center bg-sand-100">
            <span className="snap-breathe text-[44px]" aria-label="相機準備中">
              📷
            </span>
          </div>
        )}

        {!shot && (cam.status === "denied" || cam.status === "unavailable") && (
          <div
            className={cn(
              "absolute inset-0 flex flex-col items-center bg-sun-100 px-10 text-center",
              session ? "justify-start pt-28" : "justify-center"
            )}
          >
            {!session && (
              <>
                <span className="text-[52px] leading-none" aria-hidden>
                  🙈
                </span>
                <p className="mt-4 text-[17px] font-bold text-ink-900">
                  {cam.status === "denied"
                    ? "相機還沒打開"
                    : "這台裝置找不到相機"}
                </p>
                <p className="mt-1 text-[13px] text-ink-500">
                  沒關係，從相簿選一張也可以
                </p>
              </>
            )}
            <button
              type="button"
              onClick={() => captureRef.current?.click()}
              className="snap-press mt-5 flex h-11 items-center gap-2 rounded-full bg-ink-900 px-5 text-[15px] font-semibold text-white"
            >
              <ImageIcon size={18} /> 選一張照片
            </button>
            {cam.status === "denied" && (
              <button
                type="button"
                onClick={cam.retry}
                className="mt-3 text-[13px] text-ink-500 underline underline-offset-4"
              >
                再試一次相機
              </button>
            )}
          </div>
        )}

        {shot && (
          <img
            src={shot.url}
            alt="剛拍的照片"
            className="snap-pop absolute inset-0 h-full w-full object-cover"
          />
        )}

        {/* 計時中：出發照＋經過時間 */}
        {session && (
          <RunningOverlay
            session={session}
            title={task?.title ?? ""}
            compact={!!shot}
            onToggle={() => {
              const r =
                session.status === "running"
                  ? actions.pauseTimer()
                  : actions.resumeTimer();
              if (!r.ok) toast(r.error, "error");
            }}
          />
        )}

        {/* 數量型：這次做了多少 */}
        {shot &&
          mode === "checkin" &&
          task &&
          task.trackingType === "quantity" &&
          !task.simpleCheck && (
            <div className="absolute top-4 right-4 flex h-10 items-center gap-1 rounded-full bg-ink-900/45 px-1 text-white backdrop-blur-md">
              <button
                type="button"
                aria-label="少一點"
                onClick={() => setAmount((n) => Math.max(1, n - 1))}
                className="snap-press flex h-8 w-8 items-center justify-center rounded-full"
              >
                <Minus size={16} />
              </button>
              <span className="tabular min-w-[3.5rem] text-center text-[14px] font-semibold">
                {amount} {task.unit}
              </span>
              <button
                type="button"
                aria-label="多一點"
                onClick={() => setAmount((n) => Math.min(9999, n + 1))}
                className="snap-press flex h-8 w-8 items-center justify-center rounded-full"
              >
                <Plus size={16} />
              </button>
            </div>
          )}

        {/* 一句話 */}
        {shot && (
          <div className="absolute inset-x-0 bottom-16 flex justify-center px-6">
            <input
              value={caption}
              onChange={(e) => setCaption(e.target.value.slice(0, CAPTION_MAX))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing)
                  void send();
              }}
              maxLength={CAPTION_MAX}
              placeholder={PLACEHOLDER[mode]}
              aria-label="說一句話"
              enterKeyHint="send"
              className="h-11 w-auto max-w-full min-w-[11rem] rounded-full bg-ink-900/45 px-5 text-center text-[16px] font-medium text-white placeholder:text-white/75 backdrop-blur-md outline-none focus:bg-ink-900/60"
              style={{
                width: `${Math.max(
                  11,
                  Math.min(22, caption.length * 1.05 + 4)
                )}rem`,
              }}
            />
          </div>
        )}

        {/* 方框角落的小按鈕：相簿／重拍（左下）、換鏡頭（右下） */}
        {!busy && (
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-between">
            {shot ? (
              <FrameButton label="重拍" onClick={reset}>
                <X size={20} />
              </FrameButton>
            ) : (
              <FrameButton
                label="從相簿選"
                onClick={() => galleryRef.current?.click()}
              >
                <ImageIcon size={19} />
              </FrameButton>
            )}
            {!shot && cam.status === "live" && (
              <FrameButton label="換鏡頭" onClick={cam.flip}>
                <RefreshCcw size={19} />
              </FrameButton>
            )}
          </div>
        )}

        {flash > 0 && (
          <div
            key={flash}
            className="snap-flash pointer-events-none absolute inset-0 bg-white"
            aria-hidden
          />
        )}

        {busy && (
          <div className="absolute inset-0 flex items-center justify-center bg-ink-900/30 backdrop-blur-[2px]">
            <span className="snap-breathe rounded-full bg-white px-4 py-2 text-[14px] font-semibold text-ink-900">
              送出中…
            </span>
          </div>
        )}
      </div>

      {/* 快門：就是底部導覽中間那顆。相機在畫面上時浮起來變成快門；往下滑就收回成相機鍵 */}
      <div
        className="pointer-events-none fixed inset-x-0 z-40 flex justify-center"
        style={{ bottom: "calc(var(--app-nav-h) - 2.6rem)" }}
      >
        {docked ? (
          <button
            type="button"
            aria-label="回到相機"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="snap-press bg-snap pointer-events-auto flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full text-white shadow-[0_10px_24px_rgb(31_149_242/0.42)] ring-[5px] ring-mist"
          >
            <Camera size={30} strokeWidth={2.2} aria-hidden />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void (shot ? send() : shoot())}
            disabled={busy}
            aria-label={
              shot ? `送出・${MODE_LABEL[mode]}` : `拍照・${MODE_LABEL[mode]}`
            }
            className={cn(
              "snap-press snap-press-big snap-float-up pointer-events-auto flex h-[92px] w-[92px] items-center justify-center rounded-full border-[5px] bg-mist p-[5px] shadow-[0_12px_28px_rgb(20_60_110/0.22)]",
              tone.ring
            )}
          >
            <span
              className={cn(
                "flex h-full w-full flex-col items-center justify-center rounded-full text-[17px] font-bold transition-colors duration-200",
                shot ? cn(tone.fill, "text-white") : "bg-white text-ink-900"
              )}
            >
              {shot ? (
                <Send size={18} className="mb-0.5" />
              ) : (
                <Camera size={20} className="mb-0.5 text-ink-500" aria-hidden />
              )}
              {MODE_LABEL[mode]}
            </span>
          </button>
        )}
      </div>

      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void takeFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={captureRef}
        type="file"
        accept="image/*"
        capture="user"
        className="hidden"
        onChange={(e) => {
          void takeFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {/* 大家的瞬間 */}
      <div className="mt-6 flex flex-col items-center text-ink-300" aria-hidden>
        <ChevronDown size={20} className="snap-nudge" />
      </div>
      <section className="mt-2" aria-labelledby="snap-feed-title">
        <h2
          id="snap-feed-title"
          className="mb-3 px-1 text-[18px] font-bold text-ink-900"
        >
          大家的瞬間
        </h2>
        <SnapFeed />
      </section>

      <DestinationSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        state={state}
        dest={dest}
        onPick={(d, close) => {
          choose(d);
          if (close) setSheetOpen(false);
        }}
      />
    </main>
  );
}

function Header({ name }: { name: string }) {
  return (
    <header className="flex h-10 items-center justify-between px-1">
      <div className="flex min-w-0 items-center gap-2">
        <Logo size={34} />
        <p className="truncate text-[14px] font-semibold text-ink-500">
          {greeting()}
          {name ? `，${name}` : ""}
        </p>
      </div>
    </header>
  );
}

function FrameButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="snap-press pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full bg-ink-900/40 text-white backdrop-blur-md"
    >
      {children}
    </button>
  );
}

/** 計時中的疊層：角落出發照、任務名、大大的經過時間、暫停 */
function RunningOverlay({
  session,
  title,
  compact,
  onToggle,
}: {
  session: TaskSession;
  title: string;
  compact: boolean;
  onToggle: () => void;
}) {
  const running = session.status === "running";
  const now = useNow(running);
  const elapsed = sessionElapsedSeconds(session, new Date(now));
  const startUrl = usePhotoUrl(session.startPhoto ?? null);

  return (
    <>
      {session.startPhoto && (
        <div className="snap-wiggle absolute top-4 left-4 h-[76px] w-[76px] overflow-hidden rounded-[20px] bg-sand-200 shadow-float ring-[3px] ring-white">
          {startUrl && (
            <img
              src={startUrl}
              alt="出發照"
              className="h-full w-full object-cover"
            />
          )}
        </div>
      )}
      {!compact && (
        <button
          type="button"
          onClick={onToggle}
          className="snap-press absolute top-4 right-4 h-9 rounded-full bg-ink-900/40 px-4 text-[13px] font-semibold text-white backdrop-blur-md"
        >
          {running ? "暫停" : "繼續"}
        </button>
      )}
      <div
        className={cn(
          "pointer-events-none absolute flex flex-col text-white",
          compact
            ? cn(
                "top-6 items-start",
                session.startPhoto ? "left-[108px]" : "left-5"
              )
            : "inset-x-0 bottom-0 items-center bg-gradient-to-t from-ink-900/60 to-transparent pt-16 pb-6"
        )}
      >
        {!compact && (
          <span className="snap-shadow-text flex items-center gap-1.5 text-[14px] font-medium">
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                running ? "snap-blink bg-coral-400" : "bg-white/70"
              )}
              aria-hidden
            />
            {running ? title : `${title} · 暫停中`}
          </span>
        )}
        <span
          className={cn(
            "tabular snap-shadow-text font-bold tracking-tight",
            compact ? "text-[22px]" : "text-[56px] leading-none mt-1"
          )}
          aria-live="off"
        >
          {formatElapsed(elapsed)}
        </span>
      </div>
    </>
  );
}
