/**
 * 全螢幕看照片（我 › 我的照片、我的照片 › 看全部）：像相簿 App 一樣。
 * - 左右滑換張（原生 paging）；上方「3 / 12」、關閉 ✕、「⋯」（看留言、去旅程、刪除這張）
 * - 捏合放大（1–4 倍）、放大後拖著看、點兩下放大／縮回
 * - 沒放大時往下拖＝關閉（背景跟著變淡）；點一下＝收起／顯示上下資訊列
 * - 下方：旅程 · 任務、那一句話、日期時間、回應數；計時紀錄可切換看出發照
 * 底層是 RN Modal（蓋住分頁列），手勢在 UI 執行緒。
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Modal, StyleSheet, View, useWindowDimensions } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { router, type Href } from "expo-router";
import { Ellipsis, MessageCircle, Repeat2, Sailboat, Trash2, X } from "lucide-react-native";
import { commentsOf, getRoom, reactionsOf, type FeedPost } from "@paipai/core/selectors";
import { formatMinutes } from "@paipai/core/format";
import { selectState, useData } from "@/data/store";
import { CommentsSheet, type CommentTarget } from "@/features/social/CommentsSheet";
import { OwnPostSheet } from "@/features/social/OwnPostSheet";
import { PhotoImage } from "@/features/social/PhotoImage";
import { formatFullDate, formatTimeOfDay } from "@/i18n/format";
import { haptics } from "@/lib/haptics";
import { palette, radii } from "@/theme";
import { spring } from "@/theme/motion";
import { PressableScale } from "@/ui/PressableScale";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";

const MAX_SCALE = 4;

export const PhotoViewer = memo(function PhotoViewer({ posts, index, onClose }: { posts: FeedPost[]; index: number | null; onClose: () => void }) {
  const { tr } = useT();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const state = useData(selectState);
  const open = index !== null && posts.length > 0;
  const [at, setAt] = useState(index ?? 0);
  const [zoomed, setZoomed] = useState(false);
  const [chrome, setChrome] = useState(true);
  const [menu, setMenu] = useState(false);
  const [comments, setComments] = useState<CommentTarget | null>(null);
  const [remove, setRemove] = useState<FeedPost | null>(null);
  const [startSide, setStartSide] = useState<Record<string, boolean>>({});
  const dismiss = useSharedValue(0);

  useEffect(() => {
    if (index === null) return;
    setAt(index);
    setChrome(true);
    setZoomed(false);
    dismiss.value = 0;
  }, [index, dismiss]);

  const post = posts[Math.min(at, posts.length - 1)];
  const room = post && state ? getRoom(state, post.roomId) : undefined;
  const reactions = post && state ? reactionsOf(state, post.kind, post.id) : [];
  const replies = post && state ? commentsOf(state, post.kind, post.id).length : 0;
  const total = reactions.reduce((n, r) => n + r.count, 0);

  const onViewable = useRef(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    const i = viewableItems[0]?.index;
    if (typeof i === "number") setAt(i);
  }).current;

  const toggleChrome = useCallback(() => setChrome((v) => !v), []);
  const close = useCallback(() => onClose(), [onClose]);

  const bg = useAnimatedStyle(() => ({ opacity: interpolate(Math.abs(dismiss.value), [0, 300], [1, 0.25], "clamp") }));
  const chromeStyle = useAnimatedStyle(() => ({ opacity: interpolate(Math.abs(dismiss.value), [0, 80], [1, 0], "clamp") }));

  if (!open || !post) return null;

  const showStart = !!startSide[post.id] && !!post.startPhoto;
  const label = [room?.name, post.task?.title].filter(Boolean).join(" · ");
  const caption = (showStart ? post.startCaption : post.caption).trim();

  const goRoom = () => {
    setMenu(false);
    onClose();
    setTimeout(() => router.push({ pathname: "/room/[roomId]", params: { roomId: post.roomId } } as Href), 220);
  };

  return (
    <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={close}>
      <StatusBar style="light" />
      <GestureHandlerRootView style={styles.root}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.black, bg]} />
        <FlatList
          data={posts}
          horizontal
          pagingEnabled
          scrollEnabled={!zoomed}
          initialScrollIndex={Math.min(index ?? 0, posts.length - 1)}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          keyExtractor={(p) => p.id}
          showsHorizontalScrollIndicator={false}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
          windowSize={3}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          renderItem={({ item, index: i }) => (
            <ZoomPage
              photo={startSide[item.id] && item.startPhoto ? item.startPhoto : item.photo}
              width={width}
              height={height}
              active={i === at}
              dismiss={dismiss}
              onZoom={setZoomed}
              onTap={toggleChrome}
              onDismiss={close}
              testID={`viewer-page-${i}`}
            />
          )}
        />

        {/* 上方：關閉、第幾張、⋯ */}
        {chrome && (
          <Animated.View style={[styles.top, { paddingTop: insets.top + 6 }, chromeStyle]} pointerEvents="box-none">
            <LinearGradient colors={["rgba(0,0,0,0.55)", "rgba(0,0,0,0)"]} style={StyleSheet.absoluteFill} pointerEvents="none" />
            <PressableScale onPress={close} haptic="light" hitSlop={8} accessibilityLabel={tr("common.close")} style={styles.iconBtn} testID="viewer-close">
              <X size={24} color={palette.white} strokeWidth={2.4} />
            </PressableScale>
            <Text variant="callout" tabular style={styles.count}>
              {tr("viewer.position", { at: at + 1, total: posts.length })}
            </Text>
            <PressableScale onPress={() => setMenu(true)} haptic="light" hitSlop={8} accessibilityLabel={tr("viewer.more")} style={styles.iconBtn} testID="viewer-more">
              <Ellipsis size={24} color={palette.white} strokeWidth={2.4} />
            </PressableScale>
          </Animated.View>
        )}

        {/* 下方：旅程、一句話、時間、回應 */}
        {chrome && (
          <Animated.View style={[styles.bottom, { paddingBottom: insets.bottom + 14 }, chromeStyle]} pointerEvents="box-none">
            <LinearGradient colors={["rgba(0,0,0,0)", "rgba(0,0,0,0.65)"]} style={StyleSheet.absoluteFill} pointerEvents="none" />
            {!!label && (
              <View style={styles.labelRow}>
                <Sailboat size={15} color="rgba(255,255,255,0.85)" />
                <Text variant="caption" numberOfLines={1} style={{ color: "rgba(255,255,255,0.85)", fontWeight: "700", flexShrink: 1 }}>
                  {label}
                </Text>
              </View>
            )}
            {!!caption && (
              <Text variant="body" numberOfLines={4} style={{ color: palette.white, fontWeight: "600", marginTop: 4 }}>
                {caption}
              </Text>
            )}
            <View style={styles.metaRow}>
              <Text variant="caption" style={{ color: "rgba(255,255,255,0.7)" }} tabular>
                {formatFullDate(post.createdAt)} {formatTimeOfDay(post.createdAt)}
                {post.minutes != null ? ` · ${tr("feed.setOffArrived", { minutes: formatMinutes(post.minutes) })}` : ""}
              </Text>
              <View style={{ flex: 1 }} />
              {post.startPhoto && (
                <PressableScale
                  haptic="select"
                  onPress={() => setStartSide((s) => ({ ...s, [post.id]: !s[post.id] }))}
                  accessibilityLabel={showStart ? tr("feed.backToArrivalPhoto") : tr("feed.seeDeparturePhoto")}
                  style={styles.pill}
                  testID="viewer-swap"
                >
                  <Repeat2 size={15} color={palette.white} />
                  <Text variant="micro" style={{ color: palette.white }}>
                    {showStart ? tr("common.arrived") : tr("common.setOff")}
                  </Text>
                </PressableScale>
              )}
              <PressableScale
                haptic="light"
                onPress={() => setComments({ kind: post.kind, id: post.id, roomId: post.roomId, userId: post.userId, photo: post.photo, caption: post.caption })}
                accessibilityLabel={replies ? tr("social.replies", { replies }) : tr("social.reply")}
                style={styles.pill}
                testID="viewer-comments"
              >
                {total > 0 && (
                  <Text variant="micro" style={{ color: palette.white }} tabular>
                    {reactions.slice(0, 2).map((r) => r.emoji).join("")} {total}
                  </Text>
                )}
                <MessageCircle size={15} color={palette.white} />
                <Text variant="micro" style={{ color: palette.white }} tabular>
                  {replies}
                </Text>
              </PressableScale>
            </View>
          </Animated.View>
        )}

        {/* ⋯ */}
        <Sheet open={menu} onClose={() => setMenu(false)} testID="viewer-menu">
          <MenuRow icon={<MessageCircle size={20} color={palette.sea600} />} title={replies ? tr("social.replies", { replies }) : tr("social.reply")} onPress={() => (setMenu(false), setComments({ kind: post.kind, id: post.id, roomId: post.roomId, userId: post.userId, photo: post.photo, caption: post.caption }))} testID="viewer-menu-comments" />
          {room && <MenuRow icon={<Sailboat size={20} color={palette.sea600} />} title={tr("viewer.goToJourney", { name: room.name })} onPress={goRoom} testID="viewer-menu-room" />}
          <MenuRow icon={<Trash2 size={20} color={palette.coral700} />} title={tr("social.deleteThisPhoto")} danger onPress={() => (setMenu(false), setRemove(post))} testID="viewer-menu-delete" />
        </Sheet>
        <CommentsSheet target={comments} onClose={() => setComments(null)} />
        <OwnPostSheet
          post={remove}
          onClose={() => {
            // 確認刪除後 OwnPostSheet 也會呼叫 onClose：照片已經排進「5 秒可復原」，看圖也一起關掉
            setRemove(null);
          }}
          onDeleted={() => {
            setRemove(null);
            onClose();
          }}
        />
      </GestureHandlerRootView>
    </Modal>
  );
});

function MenuRow({ icon, title, onPress, danger, testID }: { icon: React.ReactNode; title: string; onPress: () => void; danger?: boolean; testID: string }) {
  return (
    <PressableScale onPress={onPress} haptic="light" scaleTo={0.98} accessibilityLabel={title} style={styles.menuRow} testID={testID}>
      <View style={[styles.menuIcon, { backgroundColor: danger ? palette.coral100 : palette.sea50 }]}>{icon}</View>
      <Text variant="bodyStrong" style={danger ? { color: palette.coral700 } : undefined}>
        {title}
      </Text>
    </PressableScale>
  );
}

/** 一頁：捏合放大、拖著看、點兩下放大、往下拖關閉 */
const ZoomPage = memo(function ZoomPage({
  photo,
  width,
  height,
  active,
  dismiss,
  onZoom,
  onTap,
  onDismiss,
  testID,
}: {
  photo: string;
  width: number;
  height: number;
  active: boolean;
  dismiss: SharedValue<number>;
  onZoom: (z: boolean) => void;
  onTap: () => void;
  onDismiss: () => void;
  testID: string;
}) {
  const scale = useSharedValue(1);
  const saved = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);
  const [zoomed, setZoomedLocal] = useState(false);
  const size = width;

  const setZ = useCallback(
    (z: boolean) => {
      setZoomedLocal(z);
      onZoom(z);
      if (z) haptics.select();
    },
    [onZoom],
  );

  // 換到別頁：縮回原狀
  useEffect(() => {
    if (active) return;
    scale.value = 1;
    saved.value = 1;
    tx.value = 0;
    ty.value = 0;
    setZoomedLocal(false);
  }, [active, scale, saved, tx, ty]);

  const gesture = useMemo(() => {
    const clampXY = (s: number) => {
      "worklet";
      const maxX = Math.max(0, (size * s - width) / 2);
      const maxY = Math.max(0, (size * s - height) / 2);
      tx.value = Math.min(maxX, Math.max(-maxX, tx.value));
      ty.value = Math.min(maxY, Math.max(-maxY, ty.value));
    };
    const pinch = Gesture.Pinch()
      .onUpdate((e) => {
        "worklet";
        scale.value = Math.min(MAX_SCALE, Math.max(0.8, saved.value * e.scale));
      })
      .onEnd(() => {
        "worklet";
        if (scale.value < 1.05) {
          scale.value = withSpring(1, spring.snappy);
          tx.value = withSpring(0, spring.snappy);
          ty.value = withSpring(0, spring.snappy);
          saved.value = 1;
          scheduleOnRN(setZ, false);
        } else {
          saved.value = scale.value;
          clampXY(scale.value);
          savedX.value = tx.value;
          savedY.value = ty.value;
          scheduleOnRN(setZ, true);
        }
      });

    const pan = zoomed
      ? Gesture.Pan()
          .averageTouches(true)
          .onUpdate((e) => {
            "worklet";
            tx.value = savedX.value + e.translationX;
            ty.value = savedY.value + e.translationY;
          })
          .onEnd(() => {
            "worklet";
            clampXY(scale.value);
            savedX.value = tx.value;
            savedY.value = ty.value;
          })
      : Gesture.Pan()
          .activeOffsetY([-14, 14])
          .failOffsetX([-14, 14])
          .onUpdate((e) => {
            "worklet";
            dismiss.value = e.translationY;
          })
          .onEnd((e) => {
            "worklet";
            if (Math.abs(e.translationY) > 120 || Math.abs(e.velocityY) > 900) {
              dismiss.value = withTiming(e.translationY > 0 ? height : -height, { duration: 180 });
              scheduleOnRN(onDismiss);
            } else {
              dismiss.value = withSpring(0, spring.dismiss);
            }
          });

    const doubleTap = Gesture.Tap()
      .numberOfTaps(2)
      .maxDelay(260)
      .onEnd((e, ok) => {
        "worklet";
        if (!ok) return;
        if (saved.value > 1) {
          scale.value = withSpring(1, spring.snappy);
          tx.value = withSpring(0, spring.snappy);
          ty.value = withSpring(0, spring.snappy);
          saved.value = 1;
          savedX.value = 0;
          savedY.value = 0;
          scheduleOnRN(setZ, false);
        } else {
          const s = 2.5;
          // 以點的地方為中心放大
          const nx = (width / 2 - e.x) * (s - 1);
          const ny = (height / 2 - e.y) * (s - 1);
          scale.value = withSpring(s, spring.snappy);
          saved.value = s;
          const maxX = Math.max(0, (size * s - width) / 2);
          const maxY = Math.max(0, (size * s - height) / 2);
          const cx = Math.min(maxX, Math.max(-maxX, nx));
          const cy = Math.min(maxY, Math.max(-maxY, ny));
          tx.value = withSpring(cx, spring.snappy);
          ty.value = withSpring(cy, spring.snappy);
          savedX.value = cx;
          savedY.value = cy;
          scheduleOnRN(setZ, true);
        }
      });
    const singleTap = Gesture.Tap()
      .maxDuration(250)
      .onEnd((_e, ok) => {
        "worklet";
        if (ok) scheduleOnRN(onTap);
      });

    return Gesture.Simultaneous(pinch, pan, Gesture.Exclusive(doubleTap, singleTap));
  }, [zoomed, size, width, height, scale, saved, tx, ty, savedX, savedY, dismiss, setZ, onTap, onDismiss]);

  const photoStyle = useAnimatedStyle(() => {
    const d = active ? dismiss.value : 0;
    const shrink = active ? interpolate(Math.abs(d), [0, 400], [1, 0.8], "clamp") : 1;
    return { transform: [{ translateX: tx.value }, { translateY: ty.value + d }, { scale: scale.value * shrink }] };
  });

  return (
    <GestureDetector gesture={gesture}>
      <View style={{ width, height, alignItems: "center", justifyContent: "center" }} collapsable={false} testID={testID}>
        <Animated.View style={[{ width: size, height: size }, photoStyle]}>
          <PhotoImage photoRef={photo} recyclingKey={photo} fit="contain" style={StyleSheet.absoluteFill} priority={active ? "high" : "normal"} />
        </Animated.View>
      </View>
    </GestureDetector>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1 },
  black: { backgroundColor: "#000" },
  top: { position: "absolute", left: 0, right: 0, top: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 10, paddingBottom: 24 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.25)" },
  count: { color: palette.white, fontWeight: "700" },
  bottom: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 18, paddingTop: 40 },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10 },
  pill: { flexDirection: "row", alignItems: "center", gap: 5, height: 32, paddingHorizontal: 12, borderRadius: radii.pill, backgroundColor: "rgba(255,255,255,0.18)" },
  menuRow: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 56, paddingVertical: 6 },
  menuIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
