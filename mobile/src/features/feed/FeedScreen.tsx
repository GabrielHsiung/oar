/**
 * 動態 `/feed`（底部分頁第一格，2026-12-10 改版：像滑 IG 一樣）。
 * 頂部：大標「動態」；列表最上面是朋友的限時動態（從相機頁搬過來）＋房間篩選膠囊，會跟著捲走；
 * 下面是滿版的貼文卡（PostCard）；下拉重整（海豹＋門檻觸感）。
 * 狀態：載入＝3 張卡片骨架；空＝海豹 clap；離線＝頂部細條「先顯示上次的照片」；尾＝海豹 sleepy。
 * 效能：卡片 memo＋穩定化資料（useFeedItems）；每頁 30 筆，onEndReachedThreshold 0.5；圖片 expo-image。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { router, useIsFocused, type Href } from "expo-router";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { useNetInfo } from "@react-native-community/netinfo";
import Animated, { Extrapolation, FadeIn, FadeOut, interpolate, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { CloudOff } from "lucide-react-native";
import { getMyRooms } from "@paipai/core/selectors";
import type { ID, Profile } from "@paipai/core/types";
import { haptics } from "@/lib/haptics";
import { storage } from "@/lib/storage";
import { palette, radii, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { PullToRefresh } from "@/ui/PullToRefresh";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { useSocialStore } from "@/features/social/bridge";
import { CommentsSheet, type CommentTarget } from "@/features/social/CommentsSheet";
import { OwnPostSheet } from "@/features/social/OwnPostSheet";
import { usePendingHidden } from "@/features/social/pendingDelete";
import { ReactionPickerSheet } from "@/features/social/ReactionPickerSheet";
import { ReactorsSheet } from "@/features/social/ReactorsSheet";
import { SafetySheet } from "@/features/social/SafetySheet";
import { UndoBar } from "@/features/social/UndoBar";
import { useFriends } from "@/features/stories/useFriends";
import { StoriesRow } from "@/features/stories/StoriesRow";
import { TAB_BAR_HEIGHT } from "@/features/nav/TabBar";
import { onTabReselect } from "@/features/nav/tabReselect";
import { PostStoryShare, type StoryShareTarget } from "@/features/share/PostStoryShare";
import { FeedSkeleton } from "./FeedSkeleton";
import { PostCard, type PostCardHandlers } from "./PostCard";
import { RoomChips } from "./RoomChips";
import { useFeedItems, type FeedItem } from "./useFeedItems";
import { FEED_SEEN_KEY } from "./seen";
import { useT } from "@/i18n";

const PAGE = 30;
/** 頂列（不含狀態列）高度：大標題在裡面，往上捲時收成置中的小標題（iOS large title 的樣子） */
const BAR_H = 52;
export { FEED_SEEN_KEY } from "./seen";

/** initialRoomId：從房間「看全部 ›」進來時先篩選那個房間 */
export function FeedScreen({ initialRoomId = null }: { initialRoomId?: ID | null } = {}) {
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const toast = useToast();
  const net = useNetInfo();
  const { state, actions, refresh, loading, pendingIds } = useSocialStore();
  const hidden = usePendingHidden();
  const [roomId, setRoomId] = useState<ID | null>(initialRoomId);
  const items = useFeedItems(state, roomId, hidden, pendingIds);
  const focused = useIsFocused();
  // 分頁列「動態」的新照片小紅點：看著動態時記下看到這裡（開著時每次有新內容也往後推）
  useEffect(() => {
    if (focused) storage.set(FEED_SEEN_KEY, Date.now());
  }, [items, focused]);
  // 從房間「看全部 ›」或推播帶 ?room= 進來：切到那個房間
  useEffect(() => {
    if (initialRoomId) setRoomId(initialRoomId);
  }, [initialRoomId]);
  // 已經在動態時再點一次「動態」：捲回最上面，然後重新整理（海豹照樣出現）
  const listRef = useRef<FlashListRef<FeedItem>>(null);
  const refreshNow = useRef<(() => void) | null>(null);
  useEffect(
    () =>
      onTabReselect("feed", () => {
        haptics.light();
        listRef.current?.scrollToOffset({ offset: 0, animated: true });
        setTimeout(() => refreshNow.current?.(), 280);
      }),
    [],
  );
  const [story, setStory] = useState<StoryShareTarget | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const data = useMemo(() => items.slice(0, limit), [items, limit]);
  const { me, friends } = useFriends(state);
  const storyUsers = useMemo(() => {
    const s = new Set<ID>();
    for (const f of me ? [me, ...friends] : friends) if (f.stories.length || f.session) s.add(f.userId);
    return s;
  }, [me, friends]);
  const rooms = useMemo(() => (state ? getMyRooms(state).filter((r) => r.status === "active") : []), [state]);
  const profiles = useMemo(() => new Map<string, Profile>((state?.profiles ?? []).map((p) => [p.id, p])), [state?.profiles]);
  const cardW = width;

  /* ───────── 面板 ───────── */
  const [comments, setComments] = useState<CommentTarget | null>(null);
  const [picker, setPicker] = useState<FeedItem | null>(null);
  const [more, setMore] = useState<FeedItem | null>(null);
  const [who, setWho] = useState<FeedItem | null>(null);

  /* ───────── 卡片動作（穩定參考，卡片 memo 才有效） ───────── */
  const latest = useRef({ actions, toast });
  latest.current = { actions, toast };
  const react = useCallback((item: FeedItem, emoji: string) => {
    const { actions: a, toast: t } = latest.current;
    const r = a.react(item.post.roomId, item.post.kind, item.post.id, emoji);
    if (!r.ok) {
      haptics.warning();
      t(r.error);
    }
  }, []);
  const handlers = useMemo<PostCardHandlers>(
    () => ({
      onReact: react,
      onHeart: (item) => {
        // 雙擊只會加 ❤️，不會取消（和 IG 一樣）
        if (item.reactions.find((r) => r.mine)?.emoji === "❤️") return;
        react(item, "❤️");
      },
      onMore: setMore,
      onReply: (item) =>
        setComments({ kind: item.post.kind, id: item.post.id, roomId: item.post.roomId, userId: item.post.userId, photo: item.post.photo, caption: item.post.caption }),
      onPicker: setPicker,
      onWho: setWho,
      onAvatar: (item) => router.push({ pathname: "/story/[userId]", params: { userId: item.post.userId } }),
      onRoom: (item) => router.push({ pathname: "/room/[roomId]", params: { roomId: item.post.roomId } } as Href),
      onStory: (item) => setStory({ photo: item.post.photo, userId: item.post.userId, roomId: item.post.roomId, caption: item.post.caption, createdAt: item.post.createdAt, date: item.post.date }),
    }),
    [react],
  );

  /* ───────── 下拉重整：完成後若有新內容 Toast「有 3 張新照片」 ───────── */
  const before = useRef<Set<ID> | null>(null);
  const onRefresh = useCallback(async () => {
    before.current = new Set(items.map((i) => i.id));
    await refresh();
    setTimeout(() => {
      before.current = null;
    }, 800);
  }, [items, refresh]);
  useEffect(() => {
    const was = before.current;
    if (!was) return;
    const fresh = items.filter((i) => !was.has(i.id) && !i.mine).length;
    if (fresh > 0) {
      before.current = null;
      toast(tr("feed.newPhotos", { fresh }));
    }
  }, [items, toast]);

  // 換房間：回到第一頁
  useEffect(() => setLimit(PAGE), [roomId]);

  const close = useCallback(() => router.navigate("/" as Href), []);

  /* ───────── 頂列：不透明底、永遠在最上層；捲動時大標題往上淡出、置中小標題淡入、下緣細線出現 ───────── */
  const headerH = insets.top + BAR_H;
  const scrollY = useSharedValue(0);
  const onListScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.value = e.nativeEvent.contentOffset.y;
  }, [scrollY]);
  const bigTitle = useAnimatedStyle(() => {
    const y = scrollY.value;
    return {
      opacity: interpolate(y, [0, 30], [1, 0], Extrapolation.CLAMP),
      transform: [
        { translateY: interpolate(y, [-80, 0, 40], [6, 0, -10], Extrapolation.CLAMP) },
        { scale: interpolate(y, [-80, 0], [1.08, 1], Extrapolation.CLAMP) },
      ],
    };
  });
  const smallTitle = useAnimatedStyle(() => {
    const y = scrollY.value;
    return {
      opacity: interpolate(y, [22, 44], [0, 1], Extrapolation.CLAMP),
      transform: [{ translateY: interpolate(y, [22, 44], [6, 0], Extrapolation.CLAMP) }],
    };
  });
  const hairline = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.value, [0, 24], [0, 1], Extrapolation.CLAMP) }));

  const offline = net.isConnected === false;
  const empty = !loading && items.length === 0;
  const moreAuthor = more ? (more.author?.displayName ?? tr("common.members")) : "";

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <StatusBar style="dark" />
      {loading ? (
        <View style={[styles.pad, { paddingTop: headerH + 8 }]}>
          <FeedSkeleton width={width - 32} />
        </View>
      ) : (
        <PullToRefresh onRefresh={onRefresh} topInset={headerH} onScroll={onListScroll} triggerRef={refreshNow}>
          {(scroll) => (
            <FlashList
              ref={listRef}
              {...scroll}
              data={data}
              keyExtractor={(i) => i.id}
              getItemType={(i) => i.type}
              renderItem={({ item }) => <PostCard item={item} width={cardW} h={handlers} canStory={storyUsers.has(item.post.userId)} />}
              extraData={storyUsers}
              contentContainerStyle={{ paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 24 }}
              ListHeaderComponent={
                <View>
                  {/* 頂列底下的位置（頂列是疊在列表上面的不透明層） */}
                  <View style={{ height: headerH }} />
                  {offline && (
                    <Animated.View entering={FadeIn.duration(dur.fast)} exiting={FadeOut.duration(dur.fast)} style={[styles.offline, { backgroundColor: c.surfaceMuted }]}>
                      <CloudOff size={14} color={c.textMuted} />
                      <Text variant="caption" color="textMuted">
                        {tr("feed.offlineShowingPhotosFromLast")}
                      </Text>
                    </Animated.View>
                  )}
                  <View style={[styles.stories, { borderBottomColor: c.line }]}>
                    <StoriesRow height={96} onPressMe={close} />
                  </View>
                  <RoomChips rooms={rooms} value={roomId} onChange={setRoomId} />
                </View>
              }
              onEndReachedThreshold={0.5}
              onEndReached={() => {
                if (limit < items.length) setLimit((n) => n + PAGE);
              }}
              drawDistance={width * 2}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={empty ? <Empty onShoot={close} /> : null}
              ListFooterComponent={!empty && limit >= items.length ? <End onShoot={close} /> : null}
            />
          )}
        </PullToRefresh>
      )}

      {/* 頂列：在列表上面（zIndex／elevation），底色不透明，捲上去的內容不會透出來 */}
      <View style={[styles.bar, { height: headerH, paddingTop: insets.top, backgroundColor: c.bg }]} testID="feed-header">
        <Animated.View style={[styles.bigTitle, bigTitle]}>
          <Text variant="title" accessibilityRole="header">
            {tr("nav.feed")}
          </Text>
        </Animated.View>
        <Animated.View style={[styles.smallTitle, { top: insets.top }, smallTitle]} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <Text variant="bodyStrong">{tr("nav.feed")}</Text>
        </Animated.View>
        <Animated.View style={[styles.hairline, { backgroundColor: c.line }, hairline]} />
      </View>

      <UndoBar />

      <PostStoryShare target={story} onClose={() => setStory(null)} />
      <CommentsSheet target={comments} onClose={() => setComments(null)} />
      <ReactionPickerSheet
        open={!!picker}
        onClose={() => setPicker(null)}
        mine={picker?.reactions.find((r) => r.mine)?.emoji ?? null}
        onPick={(e) => picker && react(picker, e)}
      />
      <ReactorsSheet reactions={who ? who.reactions : null} profiles={profiles} myId={state?.currentUserId ?? ""} onClose={() => setWho(null)} />
      <OwnPostSheet post={more?.mine ? more.post : null} onClose={() => setMore(null)} />
      {more && !more.mine && (
        <SafetySheet open onClose={() => setMore(null)} userId={more.post.userId} name={moreAuthor} target={{ kind: "post", id: more.post.id, roomId: more.post.roomId, moderate: { kind: more.post.kind, id: more.post.id } }} />
      )}
    </View>
  );
}

function Empty({ onShoot }: { onShoot: () => void }) {
  const { tr } = useT();
  return (
    <View style={styles.state}>
      <Mascot mood="clap" size={120} />
      <Text variant="headline" align="center" style={{ marginTop: 14 }}>
        {tr("feed.nobodysSharedYetTakeThe")}
      </Text>
      <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 4 }}>
        {tr("feed.yourFriendsPhotosWillShow")}
      </Text>
      <Button title={tr("feed.takeAPhoto")} onPress={onShoot} style={{ marginTop: 20, alignSelf: "stretch" }} testID="feed-empty-shoot" />
    </View>
  );
}

function End({ onShoot }: { onShoot: () => void }) {
  const { tr } = useT();
  return (
    <View style={styles.end}>
      <Mascot mood="sleepy" size={88} />
      <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 8 }}>
        {tr("feed.youreAllCaughtUpYour")}
      </Text>
      <PressableScale haptic="light" onPress={onShoot} style={[styles.endBtn, { backgroundColor: palette.sun400 }]} accessibilityLabel={tr("feed.takeAPhoto")} testID="feed-end-shoot">
        <Text variant="bodyStrong" style={{ color: palette.ink900, fontSize: 15 }}>
          {tr("feed.takeAPhoto")}
        </Text>
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: { position: "absolute", left: 0, right: 0, top: 0, zIndex: 10, overflow: "hidden" },
  bigTitle: { flex: 1, justifyContent: "center", paddingHorizontal: 18, transformOrigin: "left center" },
  smallTitle: { position: "absolute", left: 0, right: 0, height: BAR_H, alignItems: "center", justifyContent: "center" },
  hairline: { position: "absolute", left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth },
  stories: { borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: 4 },
  offline: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 28, marginHorizontal: 16, borderRadius: radii.pill, marginBottom: 4 },
  pad: { paddingHorizontal: 16, paddingTop: 8 },
  state: { alignItems: "center", paddingTop: 48, paddingHorizontal: 24 },
  end: { alignItems: "center", paddingTop: 12, paddingBottom: 12 },
  endBtn: { marginTop: 14, height: 44, paddingHorizontal: 22, borderRadius: radii.pill, alignItems: "center", justifyContent: "center" },
});
