/**
 * 動態的一則貼文（像 IG 的貼文卡，2026-12-10 依實機回饋改版）：
 * - 頭列：頭像（有限時動態時有彩色環，點了看）＋名字＋「旅程 · 任務」＋「⋯」（自己的：刪除；別人的：檢舉／封鎖）
 * - 照片：滿版正方形；雙擊 ❤️（已經 ❤️ 不會取消）＋愛心爆開＋Light 觸感；Plus 的人套他的相框
 *   計時紀錄：抵達照為主，左上疊出發照縮圖（點了兩張互換），右下「出發 → 抵達 · 32 分鐘」
 * - 動作列：❤️（再點一次收回）、💬（留言）、😊（選別的表情）；右邊是其他人的表情數
 * - 「小明、小華 和其他 3 人」（點了看是誰）→ 名字＋一句話 →「看全部 n 則留言」＋最新兩則 → 時間
 * React.memo：資料由 useFeedItems 穩定化，只有內容變了的卡片會重繪。
 */
import { memo, useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text as RNText, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { CloudUpload, Ellipsis, Heart, MessageCircle, SmilePlus, CircleFadingPlus } from "lucide-react-native";
import { formatDateShort } from "@paipai/core/dates";
import { formatMinutes } from "@paipai/core/format";
import { haptics } from "@/lib/haptics";
import { palette, radii, shadow, useTheme } from "@/theme";
import { spring } from "@/theme/motion";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { HeartBurst } from "@/features/social/HeartBurst";
import { PhotoFrame } from "@/features/social/PhotoFrame";
import { PhotoImage } from "@/features/social/PhotoImage";
import { postTime } from "@/features/social/time";
import { AvatarRing } from "@/features/stories/AvatarRing";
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
  onRoom: (item: FeedItem) => void;
  /** 做成限時動態圖分享 */
  onStory: (item: FeedItem) => void;
}

export const PostCard = memo(function PostCard({ item, width, h, canStory }: { item: FeedItem; width: number; h: PostCardHandlers; canStory: boolean }) {
  const { tr } = useT();
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const { post, author } = item;
  const name = item.mine ? tr("common.me") : (author?.displayName ?? tr("common.members"));
  const [swapped, setSwapped] = useState(false);
  const [bursts, setBursts] = useState<{ id: number; x: number; y: number }[]>([]);

  const photoSize = width;
  const hasStart = !!post.startPhoto;
  const big = swapped && hasStart ? post.startPhoto! : post.photo;
  const small = hasStart ? (swapped ? post.photo : post.startPhoto) : null;
  const caption = (swapped && hasStart ? post.startCaption : post.caption).trim();
  const hearted = item.myEmoji === "❤️";
  const total = item.reactions.reduce((n, r) => n + r.count, 0);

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
        // 手指一移動就放棄（不然從照片上往上滑時，雙擊手勢會一直等著，列表捲不動）
        .maxDistance(10)
        .onEnd((e, ok) => {
          "worklet";
          if (ok) scheduleOnRN(heart, e.x, e.y);
        }),
    [heart],
  );

  /* 愛心按鈕：按下時彈一下 */
  const heartPop = useSharedValue(1);
  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heartPop.value }] }));
  const toggleHeart = () => {
    if (!reduce) heartPop.value = withSequence(withTiming(1.3, { duration: 110 }), withSpring(1, spring.bouncy));
    h.onReact(item, "❤️");
  };

  const pop = useSharedValue(1);
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ rotate: "-4deg" }, { scale: pop.value }] }));
  const swap = () => {
    haptics.select();
    if (!reduce) pop.value = withSequence(withTiming(0.86, { duration: 90 }), withSpring(1, spring.gentle));
    setSwapped((v) => !v);
  };

  const otherEmoji = item.myEmoji && item.myEmoji !== "❤️" ? item.myEmoji : null;

  return (
    <View style={[styles.card, { width }]} testID={`feed-post-${post.id}`}>
      {/* 頭列 */}
      <View style={styles.head}>
        <PressableScale
          haptic={canStory ? "light" : false}
          scaleTo={canStory ? 0.92 : 1}
          onPress={() => canStory && h.onAvatar(item)}
          hitSlop={6}
          accessibilityLabel={canStory ? tr("feed.seeSStory", { name }) : name}
          testID={`feed-post-${post.id}-avatar`}
        >
          <AvatarRing profile={author} ring={canStory ? "new" : "none"} size={40} />
        </PressableScale>
        <Pressable style={styles.who} onPress={() => h.onRoom(item)} accessibilityRole="button" accessibilityLabel={item.label || name} testID={`feed-post-${post.id}-room`}>
          <Text variant="callout" numberOfLines={1} style={{ fontWeight: "800" }}>
            {name}
          </Text>
          {!!item.label && (
            <Text variant="caption" color="textMuted" numberOfLines={1}>
              {item.label}
            </Text>
          )}
        </Pressable>
        <PressableScale haptic="light" hitSlop={10} onPress={() => h.onMore(item)} style={styles.more} accessibilityLabel={item.mine ? tr("feed.deleteThisPhoto") : tr("common.reportOrBlock")} testID={`feed-post-${post.id}-more`}>
          <Ellipsis size={22} color={c.text} />
        </PressableScale>
      </View>

      {/* 照片（滿版）；出發照小圖是照片外面的兄弟層（不在雙擊手勢裡，Maestro／無障礙也找得到） */}
      <View style={{ width: photoSize, height: photoSize }}>
      <GestureDetector gesture={doubleTap}>
        <View style={{ width: photoSize, height: photoSize, backgroundColor: c.surfaceMuted }} collapsable={false} accessibilityHint={tr("feed.doubleTapToSendA")} testID="post-photo">
          <PhotoImage key={big} photoRef={big} recyclingKey={`${post.id}:${swapped ? "s" : "a"}`} tone={author?.avatarTone} style={StyleSheet.absoluteFill} />
          <PhotoFrame frame={item.frame} date={formatDateShort(post.date)} />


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
        {small && (
          <PressableScale haptic={false} scaleTo={0.92} onPress={swap} style={styles.thumbHit} accessibilityLabel={swapped ? tr("feed.backToArrivalPhoto") : tr("feed.seeDeparturePhoto")} testID={`feed-post-${post.id}-swap`}>
            <Animated.View style={[styles.thumb, shadow("float", "#000"), thumbStyle]}>
              <PhotoImage photoRef={small} tone={author?.avatarTone} style={styles.thumbImg} />
            </Animated.View>
          </PressableScale>
        )}
      </View>

      {/* 動作列 */}
      <View style={styles.actions}>
        <PressableScale haptic="light" scaleTo={0.85} hitSlop={6} onPress={toggleHeart} accessibilityLabel={hearted ? tr("social.remove", { emoji: "❤️" }) : tr("social.reactWith", { emoji: "❤️" })} accessibilityState={{ selected: hearted }} style={styles.action} testID={`feed-post-${post.id}-like`}>
          <Animated.View style={heartStyle}>
            <Heart size={27} strokeWidth={2.1} color={hearted ? palette.coral400 : c.text} fill={hearted ? palette.coral400 : "transparent"} />
          </Animated.View>
        </PressableScale>
        <PressableScale haptic="light" scaleTo={0.85} hitSlop={6} onPress={() => h.onReply(item)} accessibilityLabel={item.replies ? tr("social.replies", { replies: item.replies }) : tr("social.reply")} style={styles.action} testID={`feed-post-${post.id}-comment`}>
          <MessageCircle size={26} strokeWidth={2.1} color={c.text} />
        </PressableScale>
        <PressableScale haptic="light" scaleTo={0.85} hitSlop={6} onPress={() => h.onPicker(item)} accessibilityLabel={otherEmoji ? tr("social.myReactionPickAnotherEmoji", { customMine: otherEmoji }) : tr("social.moreEmoji")} style={styles.action} testID={`feed-post-${post.id}-emoji`}>
          {otherEmoji ? (
            <RNText style={styles.mineEmoji} allowFontScaling={false}>
              {otherEmoji}
            </RNText>
          ) : (
            <SmilePlus size={26} strokeWidth={2.1} color={c.text} />
          )}
        </PressableScale>
        <PressableScale haptic="light" scaleTo={0.85} hitSlop={6} onPress={() => h.onStory(item)} accessibilityLabel={tr("share.storyButton")} style={styles.action} testID={`feed-post-${post.id}-story`}>
          <CircleFadingPlus size={25} strokeWidth={2.1} color={c.text} />
        </PressableScale>
        <View style={{ flex: 1 }} />
        <Text variant="caption" color="textFaint" tabular>
          {postTime(post.createdAt)}
        </Text>
      </View>

      <View style={styles.body}>
        {/* 誰回應了 */}
        {total > 0 && (
          <Pressable onPress={() => h.onWho(item)} hitSlop={4} style={styles.summary} accessibilityRole="button" accessibilityLabel={tr("social.reactions", { total, names: item.names })} testID={`feed-post-${post.id}-reactors`}>
            <View style={styles.stack}>
              {item.reactions.slice(0, 3).map((r, i) => (
                <View key={r.emoji} style={[styles.stackItem, { backgroundColor: c.surface, borderColor: c.bg, marginLeft: i ? -7 : 0, zIndex: 3 - i }]}>
                  <RNText style={styles.stackEmoji} allowFontScaling={false}>
                    {r.emoji}
                  </RNText>
                </View>
              ))}
            </View>
            <Text variant="caption" numberOfLines={1} style={{ flex: 1, fontWeight: "700" }}>
              {item.names}
            </Text>
          </Pressable>
        )}

        {/* 名字＋一句話 */}
        {!!caption && (
          <Text variant="callout" numberOfLines={3}>
            <Text variant="callout" style={{ fontWeight: "800" }}>
              {name}
            </Text>
            {"  "}
            {caption}
          </Text>
        )}

        {/* 留言預覽 */}
        {item.replies > 2 && (
          <Pressable onPress={() => h.onReply(item)} hitSlop={4} accessibilityRole="button" testID={`feed-post-${post.id}-all-comments`}>
            <Text variant="caption" color="textMuted">
              {tr("feed.seeAllComments", { count: item.replies })}
            </Text>
          </Pressable>
        )}
        {item.preview.map((cm) => (
          <Pressable key={cm.id} onPress={() => h.onReply(item)} accessibilityRole="button">
            <Text variant="caption" numberOfLines={2} style={{ color: c.text }}>
              <Text variant="caption" style={{ fontWeight: "800", color: c.text }}>
                {cm.name}
              </Text>
              {"  "}
              {cm.content}
            </Text>
          </Pressable>
        ))}
        {item.replies === 0 && (
          <Pressable onPress={() => h.onReply(item)} hitSlop={4} accessibilityRole="button" testID={`feed-post-${post.id}-add-comment`}>
            <Text variant="caption" color="textFaint">
              {item.mine ? tr("feed.addAComment") : tr("social.replyTo", { name })}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: { paddingBottom: 18 },
  head: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 10, gap: 10 },
  who: { flex: 1, justifyContent: "center", minHeight: 40 },
  more: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  thumbHit: { position: "absolute", top: 12, left: 12 },
  thumb: { width: 72, height: 72, backgroundColor: palette.white, padding: 3, borderRadius: 10 },
  thumbImg: { flex: 1, borderRadius: 7 },
  duration: { position: "absolute", right: 12, backgroundColor: "rgba(23,35,49,0.55)", paddingHorizontal: 10, paddingVertical: 5, borderRadius: radii.pill },
  sync: { position: "absolute", right: 10, top: 10, flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(255,255,255,0.9)", paddingHorizontal: 8, paddingVertical: 4, borderRadius: radii.pill },
  actions: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingTop: 6, gap: 2 },
  action: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  mineEmoji: { fontSize: 24, lineHeight: 30 },
  body: { paddingHorizontal: 14, gap: 5 },
  summary: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 24 },
  stack: { flexDirection: "row" },
  stackItem: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", borderWidth: 1.5 },
  stackEmoji: { fontSize: 13 },
});
