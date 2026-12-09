"use client";

import { Mascot } from "@/components/brand/Mascot";

/* eslint-disable @next/next/no-img-element -- 拍好的照片是 object URL／data URL，不適合 next/image */
import {
  ChevronDown,
  ImageIcon,
  Minus,
  Plus,
  RefreshCcw,
  RotateCw,
  Send,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SnapFeed } from "@/components/feed/SnapFeed";
import { FriendsStrip } from "@/components/friends/FriendsStrip";
import { useFriends } from "@/components/friends/useFriends";
import { useToast } from "@/components/ui/Toast";
import { celebrate } from "@/lib/celebrate";
import { cn } from "@/lib/cn";
import { haptics } from "@/lib/haptics";
import { todayKey } from "@/lib/dates";
import { formatMinutes } from "@/lib/format";
import { uploadPhoto, usePhotoUrl } from "@/lib/photos";
import {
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
  stripTasks,
} from "./destination";
import { RoomBubble } from "./RoomBubble";
import { LockedStrip, type StripItem, TaskStrip } from "./TaskStrip";
import { useCamera } from "./useCamera";
import { pruneTimerLocal } from "@/components/timer/local";
import { EncourageLine, encourageText } from "@/components/encourage/Encourage";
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

  const cam = useCamera(rooms.length > 0);

  // 沒在計時時順手清掉舊計時留在這台裝置的番茄鐘／草稿
  const sessionId = session?.id ?? null;
  useEffect(() => {
    if (!sessionId) pruneTimerLocal(null);
  }, [sessionId]);
  const galleryRef = useRef<HTMLInputElement>(null);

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
    if (roomId === dest?.roomId) return;
    choose({ roomId, taskId: defaultTaskFor(state, roomId) });
  };

  // 快門跟著方框一起捲（純 CSS，不量位置）；快門被捲出畫面（或被底部導覽蓋住）時，
  // 用 IntersectionObserver 通知底部導覽把中間那顆換成「回到相機」鍵（CSS 交叉淡入，見 AppNav）
  const shutterRef = useRef<HTMLButtonElement>(null);
  useShutterDock(shutterRef, rooms.length > 0 && !!dest && !!room);
  // 不能拍照或只想打字：文字模式
  const [textMode, setTextMode] = useState(false);
  const composing = !!shot || textMode;
  const hasFriends = useFriends().friends.length > 0;

  const reset = () => {
    setShot(null);
    setTextMode(false);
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
    // 相機沒開：直接切到文字卡，一樣可以出發／抵達／打卡（要照片就按左下角的相簿）
    if (cam.status !== "live" || !video) {
      haptics.light();
      setTextMode(true);
      return;
    }
    setFlash((n) => n + 1);
    haptics.medium();
    try {
      const f = await snapFromVideo(video, cam.mirror);
      setShot({ file: f, url: URL.createObjectURL(f) });
    } catch (e) {
      toast(e instanceof Error ? e.message : "拍照失敗，再試一次", "error");
    }
  };

  const send = async () => {
    if (!composing || !dest || busy) return;
    const note = caption.trim().slice(0, CAPTION_MAX);
    // 文字模式：分享類（沒有任務／清單）一定要寫字；計時與打卡可以只按送出
    if (
      !shot &&
      !note &&
      (mode === "share" || task?.trackingType === "checklist")
    ) {
      toast("寫一句話再送出吧", "info");
      return;
    }
    setBusy(true);
    try {
      const photo = shot
        ? await uploadPhoto(shot.file, dest.roomId, state.currentUserId)
        : null;
      const shareToRoom = (taskId: string | null) =>
        actions.saveJournal({
          roomId: dest.roomId,
          entryDate: todayKey(),
          content: note || (photo ? "📷" : "✅"),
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
        // 抵達後停在剛剛計時的房間（從任務頁開始的計時也一樣）
        if (session) choose({ roomId: session.roomId, taskId: session.taskId });
        celebrate("big", `抵達！這趟 ${formatMinutes(res.minutes ?? 0)} 🎉`, encourageText("finish", state.currentUserId ?? "", session?.id));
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
      haptics.success();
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
    photo: string | null,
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
        <Header />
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
  const stripItems: StripItem[] = [
    ...stripTasks(state, dest.roomId).map(({ task: t, done }) => ({
      taskId: t.id,
      label: t.title,
      done,
    })),
    { taskId: null, label: "分享" },
  ];
  const camFailed = cam.status === "denied" || cam.status === "unavailable";

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-3 pb-32">
      <Header />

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

      {/* 要打卡哪一件：像相機切模式一樣左右滑 */}
      <div className="mt-1">
        {session ? (
          <LockedStrip
            label={task?.title ?? "任務"}
            onTap={() => toast("抵達之後就能換任務囉", "info")}
          />
        ) : (
          <TaskStrip
            items={stripItems}
            selected={Math.max(
              0,
              stripItems.findIndex((x) => x.taskId === dest.taskId)
            )}
            resetKey={dest.roomId}
            onSelect={(i) =>
              choose({ roomId: dest.roomId, taskId: stripItems[i].taskId })
            }
          />
        )}
      </div>

      {/* 方框相機＋貼在下緣的快門（一起捲動，不用 JS 算位置） */}
      <div
        className="relative mx-auto mt-3 w-full"
        /* 方框大小跟著螢幕高度縮：上面的房間列＋下緣的快門都要一眼看得到 */
        style={{
          maxWidth: `max(15rem, calc(100dvh - var(--app-nav-h) - env(safe-area-inset-top) - ${
            hasFriends ? 24.25 : 17.75
          }rem))`,
        }}
      >
      <div
        data-no-ptr
        className="relative aspect-square w-full overflow-hidden rounded-[36px] bg-ink-900 shadow-float"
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
            cam.status === "live" && !composing ? "opacity-100" : "opacity-0"
          )}
        />

        {/* 文字模式：沒有照片也能記錄 */}
        {textMode && !shot && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-sun-100 via-white to-sea-100 px-7 text-center">
            <Mascot mood="wow" size={64} />
            <textarea
              autoFocus
              value={caption}
              onChange={(e) => setCaption(e.target.value.slice(0, CAPTION_MAX))}
              maxLength={CAPTION_MAX}
              rows={3}
              placeholder={PLACEHOLDER[mode]}
              aria-label="寫一句話"
              className="mt-3 w-full bg-transparent text-center text-[22px] leading-snug font-bold text-ink-900 placeholder:text-ink-300 outline-none"
            />
            <p className="tabular absolute top-4 right-5 text-[12px] text-ink-500">
              {caption.length}/{CAPTION_MAX}
            </p>
          </div>
        )}

        {/* 相機沒在播：計時中只留計時（深色底），不擺任何會跟計時數字疊在一起的東西 */}
        {!composing && cam.status !== "live" && session && (
          <div className="bg-snap absolute inset-0" aria-hidden />
        )}

        {!composing && cam.status === "starting" && !session && (
          <div className="absolute inset-0 flex items-center justify-center bg-sand-100">
            <span className="snap-breathe text-[44px]" aria-label="相機準備中">
              📷
            </span>
          </div>
        )}

        {!composing && camFailed && !session && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-sun-100 px-8 pb-16 text-center">
            <span className="text-[44px] leading-none" aria-hidden>
              🙈
            </span>
            <p className="mt-3 text-[16px] font-bold text-ink-900">
              {cam.status === "denied" ? "相機還沒打開" : "這台裝置找不到相機"}
            </p>
            <p className="mt-1 text-[13px] leading-snug text-ink-500">
              按快門寫一句話，一樣能打卡
              <br />
              想再試相機，按右下角 ↻
            </p>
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
            compact={composing}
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
        {composing &&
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
              {/* 點數字可以直接打（讀了 30 頁不用按 29 下 ＋） */}
              <label className="flex min-w-[3.5rem] items-center justify-center gap-1 text-[14px] font-semibold">
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={9999}
                  value={amount}
                  onChange={(e) => {
                    const n = Math.floor(Number(e.target.value));
                    setAmount(Number.isFinite(n) ? Math.min(9999, Math.max(1, n)) : 1);
                  }}
                  onFocus={(e) => e.target.select()}
                  aria-label={`這次做了多少（${task.unit}）`}
                  className="tabular w-[3ch] min-w-[2ch] bg-transparent text-center outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  style={{ width: `${Math.max(2, String(amount).length) + 0.5}ch` }}
                />
                <span>{task.unit}</span>
              </label>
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
          <div className="absolute inset-x-0 bottom-[5.5rem] flex justify-center px-6">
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
            {composing ? (
              <FrameButton label={shot ? "重拍" : "回到相機"} onClick={reset}>
                <X size={20} />
              </FrameButton>
            ) : (
              <span className="flex gap-2">
                <FrameButton
                  label="從相簿選"
                  onClick={() => galleryRef.current?.click()}
                >
                  <ImageIcon size={19} />
                </FrameButton>
                <FrameButton
                  label="不拍照，只打字"
                  onClick={() => setTextMode(true)}
                >
                  <span className="text-[15px] font-black">Aa</span>
                </FrameButton>
              </span>
            )}
            {!composing && cam.status === "live" && (
              <FrameButton label="換鏡頭" onClick={cam.flip}>
                <RefreshCcw size={19} />
              </FrameButton>
            )}
            {!composing && camFailed && (
              <FrameButton label="重新開相機" onClick={cam.retry}>
                <RotateCw size={19} />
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

      {/* 快門：騎在方框下緣正中間，跟著內容一起捲；捲出畫面後由底部導覽中間的鍵接手 */}
      <div className="pointer-events-none absolute inset-x-0 -bottom-[46px] z-20 flex flex-col items-center">
        {/* 模式小標：出發／抵達／打卡／分享 */}
        <span
          className={cn(
            "mb-1.5 rounded-full px-3 py-1 text-[12px] font-bold shadow-card transition-colors duration-200",
            composing ? cn(tone.fill, "text-white") : "bg-white text-ink-700"
          )}
        >
          {composing ? `送出・${MODE_LABEL[mode]}` : MODE_LABEL[mode]}
        </span>
        <button
          ref={shutterRef}
          type="button"
          onClick={() => void (composing ? send() : shoot())}
          disabled={busy}
          aria-label={
            composing ? `送出・${MODE_LABEL[mode]}` : `拍照・${MODE_LABEL[mode]}`
          }
          className={cn(
            "snap-press snap-press-big pointer-events-auto flex h-[92px] w-[92px] items-center justify-center rounded-full border-[5px] bg-mist p-[5px] shadow-[0_12px_28px_rgb(20_60_110/0.22)]",
            tone.ring
          )}
        >
          <span
            className={cn(
              "flex h-full w-full flex-col items-center justify-center rounded-full text-[17px] font-bold transition-colors duration-200",
              composing ? cn(tone.fill, "text-white") : "bg-white text-ink-900"
            )}
          >
            {composing ? (
              <Send size={28} />
            ) : (
              <Mascot mood="happy" size={62} title="拍照" />
            )}
          </span>
        </button>
      </div>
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

      {/* 大家的瞬間 */}
      <div className="mt-[3.75rem] flex flex-col items-center text-ink-300" aria-hidden>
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

    </main>
  );
}

const WEEKDAY = ["日", "一", "二", "三", "四", "五", "六"];

/**
 * 標頭：小海豹＋「今天」＋日期（像原生 App 的大標，不打招呼、不放品牌字）。
 * 日期在用戶端算（伺服器時區可能不同），hydrate 前先留空，避免閃一下錯的日期。
 */
function Header() {
  const [d, setD] = useState<Date | null>(null);
  useEffect(() => {
    setD(new Date());
    // 跨午夜自動換日期
    const id = window.setInterval(() => setD(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <header className="flex h-10 items-center gap-2 px-1">
      <Mascot mood="happy" size={30} className="-ml-0.5 shrink-0" title="拍拍" />
      <h1 className="text-[20px] leading-none font-extrabold tracking-wide text-ink-900">今天</h1>
      <span className="tabular text-[14px] leading-none font-semibold text-ink-500">
        {d ? `${d.getMonth() + 1}月${d.getDate()}日 週${WEEKDAY[d.getDay()]}` : ""}
      </span>
    </header>
  );
}

/**
 * 快門被捲出畫面（或在小螢幕上被底部導覽蓋住）時，在 <html> 上標 data-shutter-away，
 * 底部導覽中間的「回到相機」鍵就用 CSS 淡入（AppNav／globals.css .nav-shutter）。
 * 只在跨過門檻時觸發一次，捲動中完全不跑 JS。
 */
function useShutterDock(ref: React.RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const el = ref.current;
    const root = document.documentElement;
    if (!active || !el || typeof IntersectionObserver === "undefined") return;
    // 底部導覽的高度（含安全區）：從 CSS 變數量一次就好
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;visibility:hidden;height:var(--app-nav-h)";
    document.body.appendChild(probe);
    const navH = Math.round(probe.getBoundingClientRect().height) || 84;
    probe.remove();
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.intersectionRatio < 0.5) root.dataset.shutterAway = "";
        else delete root.dataset.shutterAway;
      },
      { rootMargin: `0px 0px -${navH - 30}px 0px`, threshold: [0, 0.5, 1] }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      delete root.dataset.shutterAway;
    };
  }, [ref, active]);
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
                "top-5 items-start rounded-full bg-ink-900/45 px-3 py-1 backdrop-blur-md",
                session.startPhoto ? "left-[104px]" : "left-4"
              )
            : "inset-0 items-center justify-center bg-ink-900/25 pb-10"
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
            compact ? "text-[18px] leading-6" : "text-[56px] leading-none mt-1"
          )}
          aria-live="off"
        >
          {formatElapsed(elapsed)}
        </span>
        {!compact && <EncourageLine ctx="focus" salt={session.id} tone="onPhoto" className="mt-3 px-6" />}
      </div>
    </>
  );
}
