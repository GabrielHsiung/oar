/**
 * 「大家的瞬間」的一張卡（RN-UX §5.5）：
 * - 頭列：頭像 32＋名字＋「3 分鐘前」＋「讀經 · 閱讀」＋「⋯」；點頭像 → 他的限時動態
 * - 照片：全寬正方形拍立得（不歪）；字幕泡泡疊在照片下緣中央；Plus 的人套他的相框
 * - 計時紀錄：抵達照為主，左上疊出發照縮圖 64（白邊、-4°），右下「出發 → 抵達 · 32 分鐘」；點縮圖兩張互換
 * - 雙擊照片 ❤️（已經 ❤️ 不會取消）＋愛心爆開＋Light 觸感
 * - 回應列（ReactionBar）
 * React.memo：資料由 useFeedItems 穩定化，只有內容變了的卡片會重繪。
 */
import { memo, useCallback, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { CloudUpload, Ellipsis } from "lucide-react-native";
import { formatDateShort } from "@paipai/core/dates";
import { formatMinutes } from "@paipai/core/format";
import { haptics } from "@/lib/haptics";
import { palette, radii, shadow, useTheme } from "@/theme";
import { spring } from "@/theme/motion";
import { Avatar } from "@/ui/Avatar";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { HeartBurst } from "@/features/social/HeartBurst";
import { PhotoFrame } from "@/features/social/PhotoFrame";
import { PhotoImage } from "@/features/social/PhotoImage";
import { ReactionBar } from "@/features/social/ReactionBar";
import { postTime } from "@/features/social/time";
import type { FeedItem } from "./useFeedItems";
import { useT } from "@/i18n";

export interface PostCardHandlers {
  onReact: (item: FeedItem, emoji: string) => void;
  onHeart: (item: FeedItem) => void;
  onMore: (item: FeedItem) => void;
  onReply: (item: FeedItem) => void;
  onPicker: (item: FeedItem) => void;
  onWho: (item: FeedItem) => void;
  onAvatar: (item: FeedItem) => void;
}

/** 拍立得白邊（上左右 6、下 18） */
const EDGE = 6;
const EDGE_BOTTOM = 18;

export const PostCard = memo(function PostCard({ item, width, h, canStory }: { item: FeedItem; width: number; h: PostCardHandlers; canStory: boolean }) {
  const { tr } = useT();
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const { post, author } = item;
  const name = item.mine ? tr("common.me") : (author?.displayName ?? tr("common.members"));
  const [swapped, setSwapped] = useState(false);
  const [bursts, setBursts] = useState<{ id: number; x: number; y: number }[]>([]);

  const photoSize = width - EDGE * 2;
  const hasStart = !!post.startPhoto;
  const big = swapped && hasStart ? post.startPhoto! : post.photo;
  const small = hasStart ? (swapped ? post.photo : post.startPhoto) : null;
  const caption = (swapped && hasStart ? post.startCaption : post.caption).trim();

  const heart = useCallback(
    (x: number, y: number) => {
      setBursts((b) => [...b.slice(-2), { id: Date.now() + Math.random(), x, y }]);
      haptics.light();
      h.onHeart(item);
    },
    [h, item],
  );

  const doubleTap = useMemo(
    () =>
      Gesture.Tap()
        .numberOfTaps(2)
        .maxDelay(280)
        .onEnd((e, ok) => {
          "worklet";
          if (ok) scheduleOnRN(heart, e.x, e.y);
        }),
    [heart],
  );

  const pop = useSharedValue(1);
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ rotate: "-4deg" }, { scale: pop.value }] }));
  const swap = () => {
    haptics.select();
    if (!reduce) pop.value = withSequence(withTiming(0.86, { duration: 90 }), withSpring(1, spring.gentle));
    setSwapped((v) => !v);
  };

  return (
    <View style={[styles.card, { width }]}>
      {/* 頭列 */}
      <View style={styles.head}>
        <PressableScale haptic={canStory ? "light" : false} scaleTo={canStory ? 0.96 : 1} onPress={() => canStory && h.onAvatar(item)} hitSlop={6} accessibilityLabel={canStory ? tr("feed.seeSStory", { name }) : name} style={styles.who}>
          <Avatar profile={author} size={32} />
          <View style={{ flex: 1 }}>
            <View style={styles.nameRow}>
              <Text variant="callout" numberOfLines={1} style={{ fontWeight: "700", flexShrink: 1 }}>
                {name}
              </Text>
              <Text variant="caption" color="textFaint" tabular>
                {postTime(post.createdAt)}
              </Text>
            </View>
            {!!item.label && (
              <Text variant="micro" color="textMuted" numberOfLines={1} style={{ fontWeight: "600" }}>
                {item.label}
              </Text>
            )}
          </View>
        </PressableScale>
        <PressableScale haptic="light" hitSlop={10} onPress={() => h.onMore(item)} style={styles.more} accessibilityLabel={item.mine ? tr("feed.deleteThisPhoto") : tr("common.reportOrBlock")}>
          <Ellipsis size={20} color={c.textMuted} />
        </PressableScale>
      </View>

      {/* 拍立得 */}
      <View style={[styles.polaroid, { backgroundColor: c.paper }, shadow("card", c.shadow)]}>
        <GestureDetector gesture={doubleTap}>
          <View testID="post-photo" style={{ width: photoSize, height: photoSize }} collapsable={false} accessibilityHint={tr("feed.doubleTapToSendA")}>
            <PhotoImage key={big} photoRef={big} recyclingKey={`${post.id}:${swapped ? "s" : "a"}`} tone={author?.avatarTone} style={[StyleSheet.absoluteFill, { borderRadius: 10 }]} />
            <PhotoFrame frame={item.frame} date={formatDateShort(post.date)} />

            {small && (
              <PressableScale haptic={false} scaleTo={0.92} onPress={swap} style={styles.thumbHit} accessibilityLabel={swapped ? tr("feed.backToArrivalPhoto") : tr("feed.seeDeparturePhoto")}>
                <Animated.View style={[styles.thumb, shadow("float", c.shadow), thumbStyle]}>
                  <PhotoImage photoRef={small} tone={author?.avatarTone} style={styles.thumbImg} />
                </Animated.View>
              </PressableScale>
            )}

            {post.minutes != null && (
              <View style={[styles.duration, { bottom: (item.frame ? photoSize * 0.18 : 0) + 12 }]} pointerEvents="none">
                <Text variant="micro" style={{ color: palette.white, fontWeight: "700" }} tabular>
                  {tr("feed.setOffArrived", { minutes: formatMinutes(post.minutes) })}
                </Text>
              </View>
            )}

            {item.pending && (
              <View style={styles.sync} pointerEvents="none" accessibilityLabel={tr("feed.notSentYet")}>
                <CloudUpload size={14} color={palette.ink500} />
                <Text variant="micro" color="textMuted">
                  {tr("feed.notSentYet")}
                </Text>
              </View>
            )}

            {bursts.map((b) => (
              <HeartBurst key={b.id} x={b.x} y={b.y} onDone={() => setBursts((all) => all.filter((x) => x.id !== b.id))} />
            ))}
          </View>
        </GestureDetector>
        {!!caption && (
          <View style={styles.captionWrap} pointerEvents="none">
            <View style={[styles.caption, shadow("press", c.shadow)]}>
              <Text variant="callout" numberOfLines={2} align="center" style={{ fontWeight: "600", color: palette.ink900 }}>
                {caption}
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* 回應 */}
      <View style={styles.reactions}>
        <ReactionBar
          reactions={item.reactions}
          names={item.names}
          replies={item.replies}
          onReact={(e) => h.onReact(item, e)}
          onMore={() => h.onPicker(item)}
          onReply={() => h.onReply(item)}
          onWho={() => h.onWho(item)}
        />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: { paddingBottom: 26 },
  head: { flexDirection: "row", alignItems: "center", paddingHorizontal: 4, marginBottom: 10 },
  who: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  nameRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  more: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  polaroid: { padding: EDGE, paddingBottom: EDGE_BOTTOM, borderRadius: radii.md },
  thumbHit: { position: "absolute", top: 12, left: 12 },
  thumb: { width: 64, height: 64, backgroundColor: palette.white, padding: 3, borderRadius: 8 },
  thumbImg: { flex: 1, borderRadius: 5 },
  duration: { position: "absolute", right: 12, backgroundColor: "rgba(23,35,49,0.55)", paddingHorizontal: 10, paddingVertical: 5, borderRadius: radii.pill },
  sync: { position: "absolute", right: 10, top: 10, flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(255,255,255,0.9)", paddingHorizontal: 8, paddingVertical: 4, borderRadius: radii.pill },
  captionWrap: { position: "absolute", left: 0, right: 0, bottom: EDGE_BOTTOM - 4, alignItems: "center", paddingHorizontal: 24 },
  caption: { backgroundColor: "rgba(255,255,255,0.9)", borderRadius: 18, paddingHorizontal: 14, paddingVertical: 7, maxWidth: "100%" },
  reactions: { marginTop: 14, paddingHorizontal: 2 },
});
