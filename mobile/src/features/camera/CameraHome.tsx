import { unitLabel } from "@paipai/core/format";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, BackHandler, Keyboard, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import type { CameraType, FlashMode } from "expo-camera";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useIsFocused, useLocalSearchParams, useRouter, type Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { Images, RefreshCcw, X, Zap, ZapOff } from "lucide-react-native";
import { todayKey } from "@paipai/core/dates";
import { checklistFor, getRoom, getTask, itemDoneOn, mySession, personalTarget, roomStreak, sessionElapsedSeconds, taskDayProgress } from "@paipai/core/selectors";
import type { Task } from "@paipai/core/types";
import { StreakSheet } from "@/features/social/StreakSheet";
import { StoriesRow } from "@/features/stories/StoriesRow";
import { palette, shadow, useTheme } from "@/theme";
import { spring } from "@/theme/motion";
import { useEncouragePrefs } from "@/ui/EncourageLine";
import { Skeleton } from "@/ui/Skeleton";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { discardPendingPhoto, savePendingPhoto, useCameraStore, useNoData } from "./bridge";
import { CameraBox, type CameraBoxHandle, type CameraStatus } from "./CameraBox";
import { squareJpeg } from "./capture";
import { Celebration, type CelebrationData } from "./Celebration";
import { AmountPill, CaptionBar, ChecklistPicker } from "./Composer";
import { ConfirmShortSheet } from "./ConfirmShortSheet";
import { activeRooms, type Dest, MODE, modeFor, PLACEHOLDER, readStoredDest, resolveDest, storeDest, stripTasks, taskForRoom } from "./destination";
import { DropShot, type DropData } from "./DropShot";
import { correctedNow } from "./ElapsedText";
import { encourageText } from "./encourage";
import { feel } from "./feel";
import { DIAL, FRAME_RADIUS, HANDLE, SHUTTER_ROW, useCameraLayout } from "./layout";
import { MomentsHandle } from "./MomentsHandle";
import { RoomPickerSheet } from "./RoomPickerSheet";
import { RunningOverlay } from "./RunningOverlay";
import { FrameButton, RoundButton, Shutter } from "./Shutter";
import { EmptyDial, LockedDial, TaskDial, type DialItem } from "./TaskDial";
import { TextCard, type TextCardHandle } from "./TextCard";
import { TopBar } from "./TopBar";
import { localized, tr, useT } from "@/i18n";

type SheetName = "room" | "streak" | "short" | null;

const FLASH_NEXT: Record<FlashMode, FlashMode> = { off: "on", on: "auto", auto: "off", screen: "off" };
const FLASH_LABEL: Record<FlashMode, string> = localized(() => ({ off: tr("camera.flashOff"), on: tr("camera.flashOn"), auto: tr("camera.flashAuto"), screen: tr("camera.flashScreen") }));

/** App 在前景嗎 */
function useAppActive() {
  const [active, setActive] = useState(AppState.currentState === "active");
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setActive(s === "active"));
    return () => sub.remove();
  }, []);
  return active;
}

/**
 * 快門（相機首頁，docs/RN-UX.md §5.1–§5.4、§5.10、附錄 每日一句）。
 *
 * 版面上→下固定不捲動：頂列（房間膠囊＋🔥）→ 朋友列 → 正方形方框 → 任務轉盤 → 快門列 → 瞬間把手 →（分頁列）。
 * 拍照＝出發（開始計時）／抵達（結束）／打卡／分享；文字模式（Aa、相機不可用時自動）。
 * 狀態切換時方框與快門位置完全不動；計時跳秒只重繪 ElapsedText。
 */
export function CameraHome() {
  const { tr } = useT();
  // 版面用頁面實際高度算（第一次用螢幕高度，Splash 關掉前就量好了）
  const [rootH, setRootH] = useState<number | null>(null);
  const L = useCameraLayout(rootH);
  const { c } = useTheme();
  const toast = useToast();
  const router = useRouter();
  const params = useLocalSearchParams<{ room?: string; task?: string }>();
  const { state, actions, clockOffsetMs } = useCameraStore();
  const noData = useNoData();
  const [prefs] = useEncouragePrefs();
  const me = state?.currentUserId ?? "";

  /* ───────── 目的地（房間＋任務）與模式 ───────── */
  const rooms = useMemo(() => (state ? activeRooms(state) : []), [state]);
  const session = state ? mySession(state) : null;
  const [picked, setPicked] = useState<Dest | null>(() => readStoredDest());
  const dest = state ? resolveDest(state, picked, session) : null;
  const room = dest && state ? getRoom(state, dest.roomId) : undefined;
  const task: Task | undefined = dest?.taskId && state ? getTask(state, dest.taskId) : undefined;
  const mode = modeFor(task, session);
  const streak = state && room ? roomStreak(state, room.id) : 0;
  const roomCover = room?.coverPhoto ?? null;

  const dialItems = useMemo<DialItem[]>(() => {
    if (!state || !dest) return [];
    return [...stripTasks(state, dest.roomId).map(({ task: t, done }) => ({ taskId: t.id, label: t.title, done })), { taskId: null, label: tr("camera.justShare") }];
  }, [state, dest?.roomId, tr]); // eslint-disable-line react-hooks/exhaustive-deps
  const dialIndex = Math.max(
    0,
    dialItems.findIndex((x) => x.taskId === (dest?.taskId ?? null)),
  );

  const choose = useCallback((d: Dest) => {
    setPicked(d);
    storeDest(d);
  }, []);

  // 深連結：/(tabs)?room=<id>&task=<id>（從房間「拍一張」跳回來預選）
  useEffect(() => {
    if (!state || !params.room || mySession(state)) return;
    if (!activeRooms(state).some((r) => r.id === params.room)) return;
    const taskOk = params.task && stripTasks(state, params.room).some((x) => x.task.id === params.task);
    choose({ roomId: params.room, taskId: taskOk ? params.task! : taskForRoom(state, params.room) });
    // 只在參數變了時套用
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.room, params.task, !!state]);

  /* ───────── 相機 ───────── */
  const focused = useIsFocused();
  const appActive = useAppActive();
  const camRef = useRef<CameraBoxHandle>(null);
  const textRef = useRef<TextCardHandle>(null);
  const [facing, setFacing] = useState<CameraType>("back");
  const [flash, setFlash] = useState<FlashMode>("off");
  const [camStatus, setCamStatus] = useState<CameraStatus>("checking");
  const camBlocked = camStatus === "denied" || camStatus === "unavailable";

  /* ───────── 拍照／預覽 ───────── */
  const [shot, setShot] = useState<{ key: string; uri: string } | null>(null);
  /** null＝跟著相機狀態（相機不能用就自動文字模式） */
  const [textPref, setTextPref] = useState<boolean | null>(null);
  const textOn = !shot && (textPref ?? camBlocked);
  const composing = !!shot || textOn;
  const [caption, setCaption] = useState("");
  const [amount, setAmount] = useState(1);
  /** 清單型要勾的項目：undefined＝預設（下一個還沒勾的）、null＝只分享 */
  const [listPick, setListPick] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<SheetName>(null);
  const [celebration, setCelebration] = useState<CelebrationData | null>(null);
  const [drop, setDrop] = useState<DropData | null>(null);
  const [bump, setBump] = useState(0);

  const reset = useCallback(() => {
    Keyboard.dismiss();
    setShot(null);
    setTextPref(null);
    setCaption("");
    setAmount(1);
    setListPick(undefined);
  }, []);

  // Android 返回鍵：預覽中＝重拍（不離開 App）
  useEffect(() => {
    if (!composing || !focused) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      reset();
      return true;
    });
    return () => sub.remove();
  }, [composing, focused, reset]);

  // 清單項目（數量型、清單型的預覽額外控制）
  const listItems = useMemo(() => {
    if (!state || !task || task.trackingType !== "checklist") return [];
    const today = todayKey();
    return checklistFor(state, task, me, today).filter((it) => !itemDoneOn(state, it, me, today));
  }, [state, task, me]);
  const listChoice = listPick === undefined ? (listItems[0]?.id ?? null) : listPick;
  const showAmount = composing && mode === "checkin" && !!task && task.trackingType === "quantity" && !task.simpleCheck;
  const showList = composing && mode === "checkin" && !!task && task.trackingType === "checklist";

  /* ───────── 版面量測（只給動畫起訖點與鍵盤用；尺寸本身在 render 前就算好） ───────── */
  const [wrap, setWrap] = useState<{ y: number; h: number }>({ y: L.insets.top + 48 + L.friendsH, h: L.frameArea });
  const onWrapLayout = useCallback((e: LayoutChangeEvent) => setWrap({ y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height }), []);
  const frameRect = { x: (L.width - L.frame) / 2, y: wrap.y + (wrap.h - L.frame) / 2, size: L.frame };
  const handleTarget = { x: L.width - 60, y: wrap.y + wrap.h + DIAL + SHUTTER_ROW + HANDLE / 2 };
  const captionBottom = (wrap.h - L.frame) / 2 + 14;
  const captionGap = L.height - (frameRect.y + L.frame - 14);

  /* ───────── 白閃 ───────── */
  const flashV = useSharedValue(0);
  const flashStyle = useAnimatedStyle(() => ({ opacity: flashV.value }));

  /* ───────── 動作 ───────── */
  const takeShot = useCallback(async () => {
    if (busy) return;
    feel.shutter();
    flashV.value = withSequence(withTiming(0.9, { duration: 30 }), withTiming(0, { duration: 120 }));
    setBusy(true);
    try {
      const p = await camRef.current?.take();
      if (!p) {
        feel.warning();
        toast(tr("camera.couldntTakeThePhotoTry"));
        return;
      }
      const key = `${Date.now()}`;
      // 先顯示原圖（方框是正方形 cover，看起來跟裁好的一樣）→ 背景裁好再換掉，定格不等待
      setShot({ key, uri: p.uri });
      squareJpeg(p.uri, p.width, p.height)
        .then((sq) => setShot((cur) => (cur?.key === key ? { key, uri: sq.uri } : cur)))
        .catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }, [busy, flashV, toast, tr]);

  const pickFromGallery = useCallback(async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 1 });
      if (r.canceled || !r.assets?.[0]) return;
      const a = r.assets[0];
      const sq = await squareJpeg(a.uri, a.width, a.height);
      setShot({ key: `${Date.now()}`, uri: sq.uri });
    } catch {
      feel.warning();
      toast(tr("camera.couldntReadThisPhoto"));
    }
  }, [toast, tr]);

  const onShutter = () => {
    if (!state) return;
    if (!dest || !room) {
      feel.warning();
      toast(tr("camera.createOrJoinAJourney"));
      setSheet("room");
      return;
    }
    if (composing) {
      void send();
      return;
    }
    if (camStatus !== "live") {
      // 相機沒開：直接切到文字卡，一樣可以出發／抵達／打卡
      feel.light();
      setTextPref(true);
      return;
    }
    void takeShot();
  };

  /** 送出後：照片掉進把手（抵達改播慶祝） */
  const landed = useCallback(() => {
    setDrop(null);
    setBump((n) => n + 1);
  }, []);

  const send = async () => {
    if (!state || !dest || !room || busy) return;
    const note = caption.trim();
    if (textOn && !note) {
      textRef.current?.shake();
      return;
    }
    // 抵達不到 1 分鐘：先問（core 的 finishTimer 會直接刪掉計時）
    if (mode === "arrive" && session && sessionElapsedSeconds(session, correctedNow(clockOffsetMs)) < 60) {
      Keyboard.dismiss();
      setSheet("short");
      return;
    }
    setBusy(true);
    try {
      Keyboard.dismiss();
      const localUri = shot?.uri ?? (textOn ? await textRef.current?.capture() : null) ?? null;
      if (textOn && !localUri) {
        feel.warning();
        toast(tr("camera.couldntMakeTheTextCard"));
        return;
      }
      const photo = localUri ? await savePendingPhoto(localUri, dest.roomId) : null;
      const shareToRoom = (taskId: string | null) =>
        actions.saveJournal({ roomId: dest.roomId, entryDate: todayKey(), content: note || (photo ? "📷" : "✅"), visibility: "room", photo, taskId });
      const fail = (error: string) => {
        discardPendingPhoto(photo);
        feel.warning();
        toast(error);
      };
      const dropIt = () => localUri && setDrop({ key: `${Date.now()}`, uri: localUri });

      if (mode === "arrive" && session) {
        const res = actions.finishTimer({ photo, note });
        if (!res.ok) return fail(res.error);
        feel.success();
        choose({ roomId: session.roomId, taskId: session.taskId });
        setCelebration({
          key: session.id,
          startPhoto: session.startPhoto ?? null,
          endPhoto: localUri,
          minutes: res.minutes ?? 0,
          line: encourageText("finish", me, session.id, prefs.enabled),
        });
        setBump((n) => n + 1);
        reset();
        return;
      }

      if (mode === "depart" && task) {
        const res = actions.startTimer(dest.roomId, task.id, { photo, note });
        if (!res.ok) return fail(res.error);
        feel.depart();
        toast(tr("camera.youreOffPaipaisTimingYou"));
        dropIt();
        reset();
        return;
      }

      if (mode === "checkin" && task) {
        const r = checkIn(task, photo, note, shareToRoom);
        if (!r.ok) return fail(r.error);
        feel.success();
        toast(r.message);
        dropIt();
        reset();
        return;
      }

      const res = shareToRoom(null);
      if (!res.ok) return fail(res.error);
      feel.success();
      toast(tr("camera.shared"));
      dropIt();
      reset();
    } catch (e) {
      feel.warning();
      toast(e instanceof Error && e.message ? e.message : tr("camera.thatDidntWorkTryAgain"));
    } finally {
      setBusy(false);
    }
  };

  /** 非時間型任務的打卡（和網頁 SnapScreen 同一套規則；清單型改成真的勾選項目） */
  const checkIn = (
    t: Task,
    photo: string | null,
    note: string,
    shareToRoom: (taskId: string | null) => { ok: boolean; error?: string },
  ): { ok: true; message: string } | { ok: false; error: string } => {
    const ok = (message: string) => ({ ok: true as const, message });
    const bad = (r: { ok: boolean; error?: string }) => ({ ok: false as const, error: r.error ?? tr("camera.thatDidntWorkTryAgain") });
    if (!state || !dest) return { ok: false, error: tr("camera.thatDidntWorkTryAgain") };

    if (t.trackingType === "checklist") {
      const item = listChoice ? listItems.find((x) => x.id === listChoice) : null;
      if (item) {
        const r = item.isDaily ? actions.toggleDailyCheck(item.id) : actions.toggleChecklistItem(item.id);
        if (!r.ok) return bad(r);
      }
      const s = shareToRoom(t.id);
      if (!s.ok) return bad(s);
      return ok(item ? tr("camera.checkedOff", { title: item.title }) : tr("camera.shared"));
    }
    const base = { roomId: dest.roomId, taskId: t.id, note, photo, source: "input" as const };
    if (t.simpleCheck) {
      if (taskDayProgress(state, t, me).done) {
        const r = shareToRoom(t.id);
        return r.ok ? ok(tr("camera.alreadyCheckedInTodaySo")) : bad(r);
      }
      const r = actions.addRecord({ ...base, value: Math.max(1, personalTarget(state, t, me)) });
      return r.ok ? ok(tr("camera.checkedIn", { title: t.title })) : bad(r);
    }
    const value = t.trackingType === "free" ? 1 : amount;
    const r = actions.addRecord({ ...base, value });
    return r.ok ? ok(t.trackingType === "free" ? tr("camera.checkedIn2") : tr("camera.checkedIn3", { value, unit: unitLabel(t.unit, value) })) : bad(r);
  };

  const toggleTimer = useCallback(() => {
    if (!session) return;
    const r = session.status === "running" ? actions.pauseTimer() : actions.resumeTimer();
    if (!r.ok) {
      feel.warning();
      toast(r.error);
    }
  }, [session, actions, toast]);

  const pickRoom = useCallback(
    (roomId: string) => {
      setSheet(null);
      if (!state || session) return;
      feel.select();
      if (roomId === dest?.roomId) return;
      choose({ roomId, taskId: taskForRoom(state, roomId) });
      setListPick(undefined);
      setAmount(1);
    },
    [state, session, dest?.roomId, choose],
  );

  const onDial = useCallback(
    (i: number) => {
      if (!dest) return;
      const it = dialItems[i];
      if (!it) return;
      choose({ roomId: dest.roomId, taskId: it.taskId });
      setListPick(undefined);
      setAmount(1);
    },
    [dest, dialItems, choose],
  );

  const flip = useCallback(() => setFacing((f) => (f === "back" ? "front" : "back")), []);
  const flipR = useSharedValue(0);
  const flipStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${flipR.value}deg` }] }));
  const onFlipButton = useCallback(() => {
    flipR.value = withSpring(flipR.value + 180, spring.snappy);
    flip();
  }, [flip, flipR]);

  const endCelebration = useCallback(() => setCelebration(null), []);
  const openFeed = useCallback(() => router.push("/feed" as Href), [router]);

  const m = MODE[mode];
  const sendInk = mode === "depart" ? palette.ink900 : palette.white;
  const cornersTop = !session;

  return (
    <View style={[styles.root, { paddingTop: L.insets.top, backgroundColor: c.bg }]} onLayout={(e) => {
        const h = Math.round(e.nativeEvent.layout.height);
        if (h !== rootH) setRootH(h);
      }}>
      <StatusBar style="dark" />

      {/* 1. 頂列 */}
      <TopBar
        loading={!state || noData}
        roomName={room?.name ?? null}
        roomCover={roomCover}
        roomId={room?.id ?? null}
        locked={!!session}
        single={rooms.length <= 1}
        streak={streak}
        onRoom={() => (session ? toast(tr("camera.youCanSwitchRoomsOnce")) : setSheet("room"))}
        onStreak={() => setSheet("streak")}
      />

      {/* 2. 朋友列（限時動態，feed／stories 負責） */}
      <View style={{ height: L.friendsH }}>
        <StoriesRow height={L.friendsH} onPressMe={() => toast(tr("camera.tapTheShutterForTodays"))} />
      </View>

      {/* 3. 方框 */}
      <View style={styles.frameWrap} onLayout={onWrapLayout}>
        <View style={[styles.frame, { width: L.frame, height: L.frame, borderRadius: FRAME_RADIUS, backgroundColor: c.camera }, shadow("float", c.shadow)]}>
          <CameraBox
            ref={camRef}
            active={focused && appActive}
            facing={facing}
            flash={flash}
            gesturesEnabled={!composing}
            onStatus={setCamStatus}
            onFlip={onFlipButton}
            onTextMode={() => setTextPref(true)}
          />

          {shot && (
            <Animated.View entering={FadeIn.duration(60)} exiting={FadeOut.duration(120)} style={StyleSheet.absoluteFill}>
              <Image source={{ uri: shot.uri }} contentFit="cover" transition={0} style={StyleSheet.absoluteFill} accessibilityLabel={tr("camera.photoYouJustTook")} />
            </Animated.View>
          )}

          {textOn && <TextCard ref={textRef} value={caption} onChange={setCaption} placeholder={PLACEHOLDER[mode]} cameraDenied={camBlocked} onSubmit={() => void send()} />}

          {session && <RunningOverlay session={session} title={task?.title ?? tr("common.timer")} compact={composing} offsetMs={clockOffsetMs} onToggle={toggleTimer} />}

          {showAmount && task && <AmountPill value={amount} unit={unitLabel(task.unit, amount)} onChange={setAmount} />}
          {showList && <ChecklistPicker items={listItems} pick={listChoice} onPick={setListPick} />}

          {/* 角落浮鈕：待機 左上 Aa、右上閃光燈（計時中移到下面兩角，讓出出發照與暫停）；預覽 左上 重拍／回到相機 */}
          {composing ? (
            <View style={[styles.corner, styles.tl]}>
              <FrameButton label={shot ? tr("camera.retake") : tr("camera.backToCamera")} onPress={reset}>
                <X size={20} color={palette.white} strokeWidth={2.6} />
              </FrameButton>
            </View>
          ) : (
            <>
              <View style={[styles.corner, cornersTop ? styles.tl : styles.bl]}>
                <FrameButton label={tr("camera.noPhotoJustType")} onPress={() => setTextPref(true)}>
                  <Text style={styles.aa}>Aa</Text>
                </FrameButton>
              </View>
              {camStatus === "live" && (
                <View style={[styles.corner, cornersTop ? styles.tr : styles.br]}>
                  <FrameButton label={FLASH_LABEL[flash]} onPress={() => setFlash((f) => FLASH_NEXT[f])}>
                    {flash === "off" ? <ZapOff size={19} color={palette.white} /> : <Zap size={19} color={palette.sun400} fill={flash === "on" ? palette.sun400 : "transparent"} />}
                    {flash === "auto" && <Text style={styles.auto}>A</Text>}
                  </FrameButton>
                </View>
              )}
            </>
          )}

          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "#fff" }, flashStyle]} />
        </View>

        {composing && (
          <CaptionBar
            value={caption}
            onChange={setCaption}
            placeholder={PLACEHOLDER[mode]}
            sendColor={m.ring}
            sendInk={sendInk}
            gap={captionGap}
            bottom={captionBottom}
            showInput={!!shot}
            onSend={() => void send()}
          />
        )}
      </View>

      {/* 4. 任務轉盤 */}
      <View style={{ height: DIAL, justifyContent: "center" }}>
        {!state || noData ? (
          <View style={styles.dialSkeleton}>
            <Skeleton width={64} height={28} radius={999} />
            <Skeleton width={84} height={28} radius={999} />
            <Skeleton width={64} height={28} radius={999} />
          </View>
        ) : !dest ? (
          <EmptyDial onPress={() => setSheet("room")} />
        ) : session ? (
          <LockedDial label={task?.title ?? tr("common.tasks")} onPress={() => toast(tr("camera.youCanSwitchTasksOnce"))} />
        ) : (
          <TaskDial items={dialItems} selected={dialIndex} resetKey={dest.roomId} onSelect={onDial} />
        )}
      </View>

      {/* 5. 快門列 */}
      <View style={[styles.shutterRow, { height: SHUTTER_ROW }]}>
        <RoundButton label={tr("camera.chooseFromLibrary")} onPress={() => void pickFromGallery()}>
          <Images size={22} color={c.text} />
        </RoundButton>
        <Shutter mode={mode} composing={composing} disabled={busy} onPress={onShutter} />
        <RoundButton label={tr("camera.flipCamera")} onPress={onFlipButton} disabled={composing || camStatus !== "live"}>
          <Animated.View style={flipStyle}>
            <RefreshCcw size={22} color={c.text} />
          </Animated.View>
        </RoundButton>
      </View>

      {/* 6. 大家的瞬間 */}
      <MomentsHandle state={state} bump={bump} onOpen={openFeed} />
      <View style={{ height: L.bottomBar }} />

      {/* 送出動畫、慶祝（都不擋點擊） */}
      {drop && <DropShot data={drop} from={frameRect} to={handleTarget} onLanded={landed} />}
      {celebration && <Celebration data={celebration} originY={frameRect.y + L.frame / 2} onDone={endCelebration} />}

      <RoomPickerSheet open={sheet === "room"} onClose={() => setSheet(null)} state={state} rooms={rooms} currentId={room?.id ?? null} onPick={pickRoom} />
      <StreakSheet open={sheet === "streak"} onClose={() => setSheet(null)} roomId={room?.id ?? null} />
      <ConfirmShortSheet
        open={sheet === "short"}
        onKeep={() => {
          setSheet(null);
          reset();
        }}
        onCancelTimer={() => {
          setSheet(null);
          const r = actions.cancelTimer();
          reset();
          if (r.ok) toast(tr("camera.thisTripWasCanceled"));
          else toast(r.error);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  frameWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  frame: { overflow: "hidden" },
  corner: { position: "absolute" },
  tl: { left: 14, top: 14 },
  tr: { right: 14, top: 14 },
  bl: { left: 14, bottom: 14 },
  br: { right: 14, bottom: 14 },
  aa: { color: palette.white, fontSize: 16, fontWeight: "900" },
  auto: { position: "absolute", right: 8, bottom: 7, color: palette.sun400, fontSize: 9, fontWeight: "900" },
  shutterRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-evenly" },
  dialSkeleton: { flexDirection: "row", justifyContent: "center", gap: 10 },
});
