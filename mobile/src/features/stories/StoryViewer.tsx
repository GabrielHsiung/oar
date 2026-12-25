/**
 * 朋友限時動態（RN-UX §5.7），手勢完全照 Instagram：
 * | 點右側 2/3 | 下一張（最後一張 → 下一個人） |
 * | 點左側 1/3 | 上一張 |
 * | 按住       | 暫停（進度條停、隱藏 UI，放開恢復） |
 * | 左右滑     | 換人（3D 方塊 rotateY ±90°、perspective 800，跟手，放開 spring.snappy）＋ selection 觸感 |
 * | 下滑       | 跟手縮小＋背景變透明（> 120pt 或速度 > 800 關閉，否則 spring.dismiss 回彈） |
 * | 上滑／點輸入框 | 鍵盤上來、暫停 |
 * 每張 5 秒、LIVE 卡 8 秒（圖片載好才開始倒數）；看完全部自動關。看過的照片記在 MMKV（useFriends.markSeen）。
 * 效能：只掛載「目前、前一個、下一個」人；下一張圖先在背景載入。手勢與動畫都在 UI 執行緒。
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DEMO } from "@/data/demo-flag";
import { AppState, Keyboard, StyleSheet, TextInput, View, useWindowDimensions, type TextInputInstance } from "react-native";
import { router } from "expo-router";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardStickyView } from "react-native-keyboard-controller";
import { StatusBar } from "expo-status-bar";
import { ArrowUp, Ellipsis, Heart, X } from "lucide-react-native";
import { formatDateShort } from "@paipai/core/dates";
import { frameOf } from "@paipai/core/frames";
import { getRoom, reactionsOf, type FeedPost } from "@paipai/core/selectors";
import type { TaskSession } from "@paipai/core/types";
import { haptics } from "@/lib/haptics";
import { palette, radii } from "@/theme";
import { dur, spring } from "@/theme/motion";
import { Avatar } from "@/ui/Avatar";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { useSocialStore } from "@/features/social/bridge";
import { OwnPostSheet } from "@/features/social/OwnPostSheet";
import { PhotoFrame } from "@/features/social/PhotoFrame";
import { PhotoImage } from "@/features/social/PhotoImage";
import { PokeButton } from "@/features/social/PokeButton";
import { SafetySheet } from "@/features/social/SafetySheet";
import { postTime } from "@/features/social/time";
import { LiveCard } from "./LiveCard";
import { isSeen, markSeen, storyQueue, useFriends, type Friend } from "./useFriends";
import { useLocale, useT } from "@/i18n";

const PHOTO_MS = 5000;
const LIVE_MS = 8000;
/**
 * 示範建置（EXPO_PUBLIC_DEMO=1，只給 E2E）不自動換張：進度條一直在動，Maestro 每一步都在等畫面靜止
 * （一支流程跑 15 分鐘被逾時砍掉），而且自動換張會讓「打開 → 截圖 → 點愛心」來不及。點左右、下滑關閉照常。
 */
const AUTO_ADVANCE = !DEMO;
const HEADER_ZONE = 110; // 頂部（進度條＋頭像列）不算點擊換張

type Slide = { key: string; kind: "photo"; post: FeedPost } | { key: string; kind: "live"; session: TaskSession };

function slidesOf(f: Friend): Slide[] {
  const out: Slide[] = f.stories.map((p) => ({ key: p.id, kind: "photo", post: p }));
  if (f.session) out.push({ key: `live:${f.session.id}`, kind: "live", session: f.session });
  return out;
}

function firstUnseen(f: Friend, isMe: boolean): number {
  if (isMe) return 0;
  const i = f.stories.findIndex((p) => !isSeen(p.id));
  return i === -1 ? 0 : i;
}

export function StoryViewer({ startUserId }: { startUserId: string }) {
  const { tr } = useT();
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const toast = useToast();
  const { state, actions } = useSocialStore();
  const { me, friends } = useFriends(state);
  const myId = state?.currentUserId ?? "";

  // 打開時固定順序（看的途中有人看完／新照片也不重排）
  const [queueIds] = useState(() => storyQueue(me, friends, startUserId).map((f) => f.userId));
  const lookup = useMemo(() => {
    const m = new Map<string, Friend>();
    if (me) m.set(me.userId, me);
    for (const f of friends) m.set(f.userId, f);
    return m;
  }, [me, friends]);
  const queue = useMemo(() => queueIds.map((id) => lookup.get(id)).filter((f): f is Friend => !!f && (f.stories.length > 0 || !!f.session)), [queueIds, lookup]);

  const [curUser, setCurUser] = useState(startUserId);
  const idx = queue.findIndex((f) => f.userId === curUser);
  const friend = idx >= 0 ? queue[idx] : null;
  const slides = useMemo(() => (friend ? slidesOf(friend) : []), [friend]);
  const posRef = useRef(new Map<string, number>());
  const [sIdx, setSIdx] = useState(() => {
    const f = lookup.get(startUserId);
    return f ? firstUnseen(f, f.userId === myId) : 0;
  });
  const si = Math.min(sIdx, Math.max(0, slides.length - 1));
  const slide = slides[si] ?? null;

  /* ───────── 暫停 ───────── */
  const [hold, setHold] = useState(false);
  const [typing, setTyping] = useState(false);
  const [sheet, setSheet] = useState<"safety" | "own" | null>(null);
  const [dragging, setDragging] = useState(false);
  const [bg, setBg] = useState(false);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [restart, setRestart] = useState(0);
  const paused = hold || typing || !!sheet || dragging || bg;
  const ready = !!slide && (slide.kind === "live" || loadedKey === slide.key);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setBg(s !== "active"));
    return () => sub.remove();
  }, []);

  // 圖片一直載不到（離線）：1.5 秒後照樣開始倒數
  useEffect(() => {
    if (!slide || slide.kind !== "photo") return;
    const k = slide.key;
    const t = setTimeout(() => setLoadedKey(k), 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slide?.key]);

  /* ───────── 關閉 ───────── */
  const closing = useRef(false);
  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    Keyboard.dismiss();
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, []);

  // 目前的人不見了（封鎖、檢舉後沒照片）→ 下一位或關閉
  useEffect(() => {
    if (!state) return;
    if (queue.length === 0) close();
    else if (idx === -1) {
      const next = queue[0];
      setCurUser(next.userId);
      setSIdx(firstUnseen(next, next.userId === myId));
    }
  }, [state, queue, idx, close, myId]);

  /* ───────── 換張／換人 ───────── */
  const x = useSharedValue(Math.max(0, idx) * W);
  const prog = useSharedValue(0);
  const drag = useSharedValue(0);
  const ui = useSharedValue(1);

  useEffect(() => {
    if (idx >= 0) x.value = idx * W;
  }, [idx, W, x]);

  const enterUser = useCallback(
    (target: Friend) => {
      if (friend) posRef.current.set(friend.userId, si);
      prog.value = 0;
      setLoadedKey(null);
      setCurUser(target.userId);
      setSIdx(posRef.current.get(target.userId) ?? firstUnseen(target, target.userId === myId));
    },
    [friend, si, prog, myId],
  );

  const animateToUser = useCallback(
    (to: number) => {
      const target = queue[to];
      if (!target) return close();
      haptics.select();
      cancelAnimation(prog);
      x.value = reduce
        ? withTiming(to * W, { duration: dur.fast }, (fin) => {
            if (fin) scheduleOnRN(enterUser, target);
          })
        : withSpring(to * W, spring.snappy, (fin) => {
            if (fin) scheduleOnRN(enterUser, target);
          });
    },
    [queue, close, prog, x, reduce, W, enterUser],
  );

  const next = useCallback(() => {
    if (si < slides.length - 1) {
      prog.value = 0;
      setLoadedKey(null);
      setSIdx(si + 1);
    } else if (idx < queue.length - 1) animateToUser(idx + 1);
    else close();
  }, [si, slides.length, idx, queue.length, animateToUser, close, prog]);

  const prev = useCallback(() => {
    if (si > 0) {
      prog.value = 0;
      setLoadedKey(null);
      setSIdx(si - 1);
    } else if (idx > 0) animateToUser(idx - 1);
    else {
      // 第一個人的第一張：重新開始這張
      cancelAnimation(prog);
      prog.value = 0;
      setRestart((n) => n + 1);
    }
  }, [si, idx, animateToUser, prog]);

  // 進度條：只在「目前這張、沒暫停、圖片好了」時走
  const nextRef = useRef(next);
  nextRef.current = next;
  const callNext = useCallback(() => nextRef.current(), []);
  useEffect(() => {
    if (!slide || paused || !ready || !AUTO_ADVANCE) {
      cancelAnimation(prog);
      return;
    }
    const total = slide.kind === "live" ? LIVE_MS : PHOTO_MS;
    const left = Math.max(0, total * (1 - prog.value));
    // 進度條是計時器不是裝飾：系統「移除動畫」（動畫速度 0）時 Reanimated 預設會把動畫瞬間做完 → 每張一打開就跳下一張、
    // 看完自己關掉。計時一律照實際秒數走（ReduceMotion.Never）
    prog.value = withTiming(1, { duration: left, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (fin) => {
      if (fin) scheduleOnRN(callNext);
    });
    return () => cancelAnimation(prog);
    // slide 物件會跟著資料更新換新的；只看 key／kind，進度從目前位置接著走
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slide?.key, slide?.kind, paused, ready, restart, prog, callNext]);

  // 看過了
  useEffect(() => {
    if (slide?.kind === "photo" && slide.post.userId !== myId) markSeen(slide.post.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slide?.key, myId]);

  // 按住時隱藏 UI
  useEffect(() => {
    ui.value = withTiming(hold ? 0 : 1, { duration: dur.fast });
  }, [hold, ui]);

  /* ───────── 手勢 ───────── */
  const inputRef = useRef<TextInputInstance>(null);
  const api = useRef({ next, prev, close, setHold, setDragging, animateToUser, focusReply: () => inputRef.current?.focus() });
  api.current = { next, prev, close, setHold, setDragging, animateToUser, focusReply: () => inputRef.current?.focus() };
  const js = useMemo(
    () => ({
      next: () => api.current.next(),
      prev: () => api.current.prev(),
      close: () => api.current.close(),
      hold: (v: boolean) => api.current.setHold(v),
      dragging: (v: boolean) => api.current.setDragging(v),
      toUser: (i: number) => api.current.animateToUser(i),
      reply: () => api.current.focusReply(),
      select: () => haptics.select(),
    }),
    [],
  );
  const idxSV = useSharedValue(idx);
  const axisSV = useSharedValue(0); // 1 水平（換人）、2 垂直（關閉／回覆）
  const liveSV = useSharedValue(slide?.kind === "live" ? 1 : 0);
  useEffect(() => {
    liveSV.value = slide?.kind === "live" ? 1 : 0;
  }, [slide?.kind, liveSV]);
  const lastSV = useSharedValue(queue.length - 1);
  useEffect(() => {
    idxSV.value = idx;
    lastSV.value = queue.length - 1;
  }, [idx, queue.length, idxSV, lastSV]);

  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .minDistance(8)
      .onStart((e) => {
        "worklet";
        axisSV.value = Math.abs(e.translationX) > Math.abs(e.translationY) ? 1 : 2;
        scheduleOnRN(js.dragging, true);
      })
      .onUpdate((e) => {
        "worklet";
        if (axisSV.value === 1) {
          const base = idxSV.value * W;
          let dx = -e.translationX;
          const atStart = idxSV.value === 0 && dx < 0;
          const atEnd = idxSV.value === lastSV.value && dx > 0;
          if (atStart) dx *= 0.3;
          if (atEnd) dx *= 0.5;
          x.value = base + dx;
        } else {
          drag.value = Math.max(0, e.translationY);
        }
      })
      .onEnd((e) => {
        "worklet";
        if (axisSV.value === 1) {
          const moved = -e.translationX - e.velocityX * 0.15;
          const dir = moved > W * 0.22 ? 1 : moved < -W * 0.22 ? -1 : 0;
          const to = idxSV.value + dir;
          if (dir === 1 && to > lastSV.value) {
            scheduleOnRN(js.close);
          } else if (dir !== 0 && to >= 0) {
            scheduleOnRN(js.toUser, to);
          } else {
            x.value = withSpring(idxSV.value * W, { ...spring.snappy, velocity: -e.velocityX });
          }
        } else if (e.translationY > 120 || e.velocityY > 800) {
          drag.value = withTiming(H, { duration: dur.base, easing: Easing.out(Easing.quad) });
          scheduleOnRN(js.close);
        } else {
          drag.value = withSpring(0, { ...spring.dismiss, velocity: e.velocityY });
          if (e.translationY < -60 || e.velocityY < -800) scheduleOnRN(js.reply);
        }
      })
      .onFinalize(() => {
        "worklet";
        scheduleOnRN(js.dragging, false);
      });

    const tap = Gesture.Tap()
      .maxDuration(260)
      // 手指有移動就不是點：快速往左右滑時，點擊不能同時觸發「下一張」（不然滑動換人會變成換張）
      .maxDistance(12)
      .onEnd((e, ok) => {
        "worklet";
        if (!ok || e.y < HEADER_ZONE) return;
        // LIVE 卡下半部是「幫他加油」按鈕，點那裡不換張
        if (liveSV.value === 1 && e.y > H * 0.55) return;
        if (e.x < W / 3) scheduleOnRN(js.prev);
        else scheduleOnRN(js.next);
      });

    const longPress = Gesture.LongPress()
      .minDuration(220)
      .maxDistance(12)
      .onStart(() => {
        "worklet";
        scheduleOnRN(js.hold, true);
      })
      .onFinalize(() => {
        "worklet";
        scheduleOnRN(js.hold, false);
      });

    // Race：滑動一成立（移動超過 8）就取消點擊與長按；點擊＝換張，滑動＝換人
    return Gesture.Race(pan, Gesture.Exclusive(longPress, tap));
  }, [W, H, js, x, drag, idxSV, lastSV, axisSV, liveSV]);

  /* ───────── 樣式 ───────── */
  const rootStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: drag.value }, { scale: interpolate(drag.value, [0, H], [1, 0.85], "clamp") }],
    borderRadius: interpolate(drag.value, [0, 80], [0, 28], "clamp"),
  }));
  const backdrop = useAnimatedStyle(() => ({ opacity: interpolate(drag.value, [0, 320], [1, 0], "clamp") }));
  const uiStyle = useAnimatedStyle(() => ({ opacity: ui.value }));

  if (!friend || !slide) {
    return <View style={[StyleSheet.absoluteFill, { backgroundColor: palette.black }]} />;
  }

  const name = friend.userId === myId ? tr("common.me") : (friend.profile?.displayName ?? tr("common.friend"));
  const post = slide.kind === "photo" ? slide.post : null;
  const mineHeart = post && state ? reactionsOf(state, post.kind, post.id).find((r) => r.mine)?.emoji === "❤️" : false;
  const isMe = friend.userId === myId;
  const nextSlide = slides[si + 1] ?? (queue[idx + 1] ? slidesOf(queue[idx + 1])[0] : null);

  const sendReply = (text: string) => {
    if (!post) return false;
    const t = text.trim();
    if (!t) return false;
    const r = actions.addComment(post.roomId, post.kind, post.id, t.slice(0, 300));
    if (!r.ok) {
      haptics.warning();
      toast(r.error);
      return false;
    }
    haptics.light();
    toast(tr("stories.replySent"));
    Keyboard.dismiss();
    return true;
  };

  const heart = () => {
    if (!post) return;
    const r = actions.react(post.roomId, post.kind, post.id, "❤️");
    if (!r.ok) toast(r.error);
    else haptics.light();
  };

  return (
    <View style={StyleSheet.absoluteFill}>
      <StatusBar style="light" />
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.92)" }, backdrop]} pointerEvents="none" />
      <Animated.View style={[styles.root, rootStyle]}>
        <GestureDetector gesture={gesture}>
          <View style={StyleSheet.absoluteFill} collapsable={false}>
            {[idx - 1, idx, idx + 1].map((k) => {
              const f = queue[k];
              if (!f) return null;
              const active = k === idx;
              const fs = active ? slides : slidesOf(f);
              const at = active ? si : Math.min(posRef.current.get(f.userId) ?? firstUnseen(f, f.userId === myId), fs.length - 1);
              return (
                <CubePage key={f.userId} k={k} x={x} W={W} reduce={reduce}>
                  <StoryPage
                    friend={f}
                    slides={fs}
                    at={at}
                    active={active}
                    prog={prog}
                    myId={myId}
                    W={W}
                    H={H}
                    top={insets.top}
                    uiStyle={uiStyle}
                    roomName={state ? (getRoom(state, (fs[at]?.kind === "photo" ? fs[at].post.roomId : f.session?.roomId) ?? "")?.name ?? "") : ""}
                    onLoaded={active ? setLoadedKey : undefined}
                    onClose={close}
                    onMore={() => setSheet(f.userId === myId ? "own" : "safety")}
                  />
                </CubePage>
              );
            })}
            {/* 下一張先在背景載入 */}
            {nextSlide?.kind === "photo" && <PhotoImage photoRef={nextSlide.post.photo} style={styles.prefetch} priority="low" />}
          </View>
        </GestureDetector>

        {/* 底部：回覆／❤️／敲一下（不跟著方塊轉，鍵盤上來時貼著鍵盤） */}
        <KeyboardStickyView style={styles.footerWrap} offset={{ opened: 0, closed: 0 }}>
          <Animated.View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 6 }, uiStyle]}>
            {isMe ? (
              <MyStoryFooter post={post} />
            ) : (
              <>
                {post ? (
                  <ReplyInput
                    ref={inputRef}
                    key={post.id}
                    placeholder={tr("stories.replyTo", { name })}
                    onFocus={() => setTyping(true)}
                    onBlur={() => setTyping(false)}
                    onSend={sendReply}
                  />
                ) : (
                  <View style={{ flex: 1 }} />
                )}
                {post && (
                  <PressableScale haptic={false} scaleTo={0.8} onPress={heart} hitSlop={6} style={styles.iconBtn} testID="story-heart" accessibilityLabel={mineHeart ? tr("stories.takeBackHeart") : tr("stories.sendAHeart")}>
                    <Heart size={26} strokeWidth={2.2} color={mineHeart ? palette.coral400 : palette.white} fill={mineHeart ? palette.coral400 : "transparent"} />
                  </PressableScale>
                )}
                {!typing && <PokeButton variant="glass" target={{ userId: friend.userId, roomIds: friend.roomIds, session: friend.session }} name={friend.profile?.displayName ?? tr("common.friend")} />}
              </>
            )}
          </Animated.View>
        </KeyboardStickyView>
      </Animated.View>

      {!isMe && (
        <SafetySheet
          open={sheet === "safety"}
          onClose={() => setSheet(null)}
          userId={friend.userId}
          name={friend.profile?.displayName ?? tr("common.friend")}
          target={post ? { kind: "post", id: post.id, roomId: post.roomId } : undefined}
        />
      )}
      {isMe && <OwnPostSheet post={sheet === "own" ? post : null} onClose={() => setSheet(null)} />}
    </View>
  );
}

/** 3D 方塊的一面：相對位置 d = k − x/W ∈ [−1, 1]，繞共用的那條邊轉 d×90° */
const CubePage = memo(function CubePage({ k, x, W, reduce, children }: { k: number; x: SharedValue<number>; W: number; reduce: boolean; children: React.ReactNode }) {
  useLocale();
  const style = useAnimatedStyle(() => {
    const d = k - x.value / W;
    if (reduce) return { transform: [{ translateX: d * W }], opacity: 1 - Math.min(1, Math.abs(d)) * 0.3 };
    const clamped = Math.max(-1, Math.min(1, d));
    const pivot = clamped > 0 ? -W / 2 : W / 2;
    return {
      transform: [{ perspective: 800 }, { translateX: d * W }, { translateX: pivot }, { rotateY: `${clamped * 90}deg` }, { translateX: -pivot }],
      opacity: Math.abs(d) >= 1 ? 0 : 1,
    };
  });
  return <Animated.View style={[StyleSheet.absoluteFill, styles.face, style]}>{children}</Animated.View>;
});

const StoryPage = memo(function StoryPage({
  friend,
  slides,
  at,
  active,
  prog,
  myId,
  W,
  H,
  top,
  uiStyle,
  roomName,
  onLoaded,
  onClose,
  onMore,
}: {
  friend: Friend;
  slides: Slide[];
  at: number;
  active: boolean;
  prog: SharedValue<number>;
  myId: string;
  W: number;
  H: number;
  top: number;
  uiStyle: ReturnType<typeof useAnimatedStyle>;
  roomName: string;
  onLoaded?: (key: string) => void;
  onClose: () => void;
  onMore: () => void;
}) {
  const { tr } = useT();
  const slide = slides[at];
  const size = Math.min(W, H * 0.62);
  const name = friend.userId === myId ? tr("common.me") : (friend.profile?.displayName ?? tr("common.friend"));
  const time = slide?.kind === "photo" ? postTime(slide.post.createdAt) : slide ? postTime(slide.session.startTime) : "";
  return (
    <View style={styles.page}>
      <View style={[styles.media, { paddingBottom: 90 }]}>
        {slide?.kind === "photo" && (
          <View style={{ width: size, height: size }}>
            <PhotoImage
              key={slide.key}
              photoRef={slide.post.photo}
              tone={friend.profile?.avatarTone}
              style={[StyleSheet.absoluteFill, { borderRadius: W - size > 8 ? radii.lg : 0 }]}
              priority={active ? "high" : "normal"}
              onLoad={onLoaded ? () => onLoaded(slide.key) : undefined}
            />
            <PhotoFrame frame={frameOf(friend.profile)} date={formatDateShort(slide.post.date)} />
            {!!slide.post.caption && (
              <View style={styles.captionWrap} pointerEvents="none">
                <View style={styles.caption}>
                  <Text variant="callout" numberOfLines={2} align="center" style={{ fontWeight: "600" }}>
                    {slide.post.caption}
                  </Text>
                </View>
              </View>
            )}
          </View>
        )}
        {slide?.kind === "live" && (
          <LiveCard session={slide.session} task={friend.sessionTask} userId={friend.userId} roomIds={friend.roomIds} name={friend.profile?.displayName ?? tr("common.friend")} active={active} size={size} />
        )}
      </View>

      <Animated.View style={[styles.header, { paddingTop: top + 8 }, uiStyle]}>
        <View style={styles.bars}>
          {slides.map((s, i) => (
            <Segment key={s.key} state={i < at ? "done" : i > at ? "todo" : "now"} prog={active ? prog : undefined} />
          ))}
        </View>
        <View style={styles.who}>
          <Avatar profile={friend.profile} size={34} />
          <View style={{ flex: 1 }}>
            <View style={styles.nameRow}>
              <Text variant="callout" numberOfLines={1} style={{ color: palette.white, fontWeight: "700", flexShrink: 1 }}>
                {name}
              </Text>
              <Text variant="caption" style={{ color: "rgba(255,255,255,0.7)" }}>
                {time}
              </Text>
            </View>
            {!!roomName && (
              <Text variant="micro" numberOfLines={1} style={{ color: "rgba(255,255,255,0.7)", fontWeight: "500" }}>
                {roomName}
              </Text>
            )}
          </View>
          {slide?.kind === "photo" && (
            <PressableScale haptic="light" hitSlop={10} onPress={onMore} style={styles.headBtn} accessibilityLabel={friend.userId === myId ? tr("stories.more") : tr("common.reportOrBlock")}>
              <Ellipsis size={22} color={palette.white} />
            </PressableScale>
          )}
          <PressableScale haptic="light" testID="story-close" hitSlop={10} onPress={onClose} style={styles.headBtn} accessibilityLabel={tr("common.off")}>
            <X size={24} color={palette.white} />
          </PressableScale>
        </View>
      </Animated.View>
    </View>
  );
});

/** 頂部分段進度條的一段（2pt，間距 4） */
function Segment({ state, prog }: { state: "done" | "now" | "todo"; prog?: SharedValue<number> }) {
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: state === "done" ? 1 : state === "todo" ? 0 : (prog?.value ?? 0) }] }));
  return (
    <View style={styles.seg}>
      <Animated.View style={[styles.segFill, fill]} />
    </View>
  );
}

const ReplyInput = memo(function ReplyInput({
  ref,
  placeholder,
  onFocus,
  onBlur,
  onSend,
}: {
  ref: React.Ref<TextInputInstance>;
  placeholder: string;
  onFocus: () => void;
  onBlur: () => void;
  onSend: (t: string) => boolean;
}) {
  const { tr } = useT();
  const [text, setText] = useState("");
  const can = text.trim().length > 0;
  return (
    <View style={styles.reply}>
      <TextInput
        ref={ref}
        value={text}
        onChangeText={(t) => setText(t.slice(0, 300))}
        placeholder={placeholder}
        placeholderTextColor="rgba(255,255,255,0.65)"
        selectionColor={palette.sun400}
        cursorColor={palette.sun400}
        onFocus={onFocus}
        onBlur={onBlur}
        returnKeyType="send"
        submitBehavior="blurAndSubmit"
        onSubmitEditing={() => {
          if (onSend(text)) setText("");
        }}
        style={styles.replyInput}
        maxLength={300}
      />
      {can && (
        <PressableScale
          haptic={false}
          onPress={() => {
            if (onSend(text)) setText("");
          }}
          style={styles.replySend}
          accessibilityLabel={tr("common.send")}
        >
          <ArrowUp size={18} strokeWidth={2.8} color={palette.ink900} />
        </PressableScale>
      )}
    </View>
  );
});

/** 自己的限時動態：底部顯示誰回應了 */
function MyStoryFooter({ post }: { post: FeedPost | null }) {
  const { tr } = useT();
  const { state } = useSocialStore();
  if (!post || !state) return <View style={{ flex: 1, height: 44 }} />;
  const rs = reactionsOf(state, post.kind, post.id);
  const total = rs.reduce((n, r) => n + r.count, 0);
  return (
    <View style={styles.mine}>
      <Text style={{ fontSize: 18 }}>{rs.slice(0, 3).map((r) => r.emoji).join("") || "✨"}</Text>
      <Text variant="callout" style={{ color: palette.white, fontWeight: "600" }}>
        {total ? tr("stories.reactions", { total }) : tr("stories.noReactionsYet")}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.black, overflow: "hidden" },
  face: { backfaceVisibility: "hidden", backgroundColor: palette.black },
  page: { flex: 1 },
  media: { flex: 1, alignItems: "center", justifyContent: "center" },
  captionWrap: { position: "absolute", left: 0, right: 0, bottom: -18, alignItems: "center" },
  caption: { backgroundColor: "rgba(255,255,255,0.92)", borderRadius: 18, paddingHorizontal: 16, paddingVertical: 8, maxWidth: "86%" },
  header: { position: "absolute", left: 0, right: 0, top: 0, paddingHorizontal: 10 },
  bars: { flexDirection: "row", gap: 4, paddingHorizontal: 2 },
  seg: { flex: 1, height: 2, borderRadius: 1, backgroundColor: "rgba(255,255,255,0.35)", overflow: "hidden" },
  segFill: { flex: 1, backgroundColor: palette.white, transformOrigin: "left" },
  who: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12, paddingLeft: 4 },
  nameRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  headBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  footerWrap: { position: "absolute", left: 0, right: 0, bottom: 0 },
  footer: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingTop: 10 },
  reply: { flex: 1, height: 46, borderRadius: radii.pill, borderWidth: 1.2, borderColor: "rgba(255,255,255,0.55)", flexDirection: "row", alignItems: "center", paddingLeft: 18, paddingRight: 5 },
  replyInput: { flex: 1, color: palette.white, fontSize: 16, height: "100%", paddingVertical: 0 },
  replySend: { width: 36, height: 36, borderRadius: 18, backgroundColor: palette.sun400, alignItems: "center", justifyContent: "center" },
  iconBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  mine: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, height: 44, paddingHorizontal: 6 },
  prefetch: { position: "absolute", width: 1, height: 1, opacity: 0 },
});
