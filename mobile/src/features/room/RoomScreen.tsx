/**
 * 房間 `/room/[roomId]`（RN-UX §6.2）：
 * - 頂部：封面 180pt（下拉放大、往上捲 parallax 0.5，UI 執行緒）＋房名＋成員頭像疊＋🔥；
 *   捲過 120pt 收成小 header（房名置中）；右上「⋯」→ 設定、邀請、初衷
 * - 分段：首頁｜任務｜聊天｜進度，吸頂、**不可左右滑**；切換即時、各段第一次打開才掛載，之後保留（凍結不重繪）
 * - 聊天段：header 固定收合，聊天填滿下面（輸入列跟著鍵盤）
 * - 浮動「📷 拍一張」（首頁、任務）：回相機並預選此房
 * 狀態：載入（沒快照）＝骨架；找不到房間＝海豹 sleepy；已結束＝綠色「旅程完成 🎉」
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { RefreshControl, StyleSheet, View, useWindowDimensions } from "react-native";
import { router, type Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Freeze } from "react-freeze";
import Animated, {
  Extrapolation,
  FadeIn,
  interpolate,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { Camera, ChevronLeft, Compass, Ellipsis, Settings, Share2 } from "lucide-react-native";
import { daysLeft, daysUntilStart, journeyDay } from "@paipai/core/dates";
import { getRoom, getRoomMembers, isAdmin, isMember, roomStreak, unreadCount } from "@paipai/core/selectors";
import type { Room } from "@paipai/core/types";
import { selectState, useData, useRefresh } from "@/data/store";
import { StreakSheet } from "@/features/social/StreakSheet";
import { UndoBar } from "@/features/social/UndoBar";
import { haptics } from "@/lib/haptics";
import { palette, radii, shadow, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { Avatar } from "@/ui/Avatar";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Sheet } from "@/ui/Sheet";
import { Skeleton } from "@/ui/Skeleton";
import { Text } from "@/ui/Text";
import { ChatTab } from "./chat/ChatTab";
import { CoverArt } from "./CoverArt";
import { HomeTab } from "./home/HomeTab";
import { journeyPhase } from "./journeyPhase";
import { JourneyBanner } from "./JourneyStatus";
import { shareInvite } from "./invite";
import { ProgressTab } from "./progress/ProgressTab";
import { SegmentedTabs } from "./SegmentedTabs";
import { TasksTab } from "./tasks/TasksTab";
import { useRoomColors } from "./theme";
import { localized, tr, useT } from "@/i18n";

/** 3 個分頁：首頁（含今天的任務）／聊天／回顧（「tasks」保留給舊連結，會導到首頁） */
export type RoomTab = "home" | "tasks" | "chat" | "progress";
const TABS: { key: RoomTab; label: string }[] = localized(() => [
  { key: "home", label: tr("room.home") },
  { key: "chat", label: tr("room.chat") },
  { key: "progress", label: tr("room.progress") },
]);

const COVER = 180;
const INFO = 108;
const TABS_H = 60;
const COLLAPSE_AT = 120;
/** 浮動「拍一張」的高度與離底距離：內容底部要留這麼多空間（＋手勢列）才不會被它蓋住 */
const FAB_H = 52;
const FAB_GAP = 18;

/** 回相機並預選這個房間（RN-UX §2.3：/(tabs)?room=<id>） */
export function snapInRoom(roomId: string, taskId?: string) {
  router.dismissTo({ pathname: "/", params: taskId ? { room: roomId, task: taskId } : { room: roomId } } as Href);
}

export function RoomScreen({ roomId, initialTab }: { roomId: string; initialTab?: RoomTab }) {
  const state = useData(selectState);
  if (!state) return <RoomSkeleton />;
  const room = getRoom(state, roomId);
  if (!room || !isMember(state, roomId)) return <RoomMissing />;
  return <RoomBody room={room} initialTab={initialTab} />;
}

function RoomBody({ room, initialTab: tabArg = "home" }: { room: Room; initialTab?: RoomTab }) {
  const initialTab: RoomTab = tabArg === "tasks" ? "home" : tabArg;
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const colors = useRoomColors(room);
  const refresh = useRefresh();
  const state = useData(selectState)!;
  const members = getRoomMembers(state, room.id);
  const streak = roomStreak(state, room.id);
  const unread = unreadCount(state, room.id, ["chat"]);

  const coverH = COVER + insets.top;
  const heroH = coverH + INFO;
  const barH = insets.top + 52;
  const collapseY = heroH - barH;

  const [tab, setTabState] = useState<RoomTab>(initialTab);
  const [visited, setVisited] = useState<Set<RoomTab>>(() => new Set([initialTab]));
  const [moreOpen, setMoreOpen] = useState(false);
  const [streakOpen, setStreakOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [collapsed, setCollapsed] = useState(initialTab === "chat");

  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useSharedValue(0);
  const chatSV = useSharedValue(initialTab === "chat" ? 1 : 0);
  const saved = useRef<Partial<Record<RoomTab, number>>>({});

  // 浮動「拍一張」：往下捲（看內容）時收起、往上捲或回到頂端時出現（像 Gmail／IG 的浮動鈕），UI 執行緒
  const fabShown = useSharedValue(1);
  const lastY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    const y = e.contentOffset.y;
    const dy = y - lastY.value;
    const atEnd = y + e.layoutMeasurement.height >= e.contentSize.height - 24;
    let want = fabShown.value;
    if (y < 40 || atEnd) want = 1;
    else if (dy > 6) want = 0;
    else if (dy < -6) want = 1;
    if (Math.abs(dy) > 6 || y < 40 || atEnd) lastY.value = y;
    if (want !== fabShown.value) fabShown.value = want;
    scrollY.value = y;
  });
  const fabAnim = useSharedValue(1);
  useAnimatedReaction(
    () => fabShown.value,
    (v, prev) => {
      if (v !== prev) fabAnim.value = withTiming(v, { duration: dur.fast });
    },
  );
  const fabStyle = useAnimatedStyle(() => ({
    opacity: fabAnim.value,
    transform: [{ translateY: (1 - fabAnim.value) * (FAB_H + 40) }, { scale: 0.9 + 0.1 * fabAnim.value }],
  }));

  useAnimatedReaction(
    () => chatSV.value > 0.5 || scrollY.value > COLLAPSE_AT,
    (now, prev) => {
      if (now !== prev) scheduleOnRN(setCollapsed, now);
    },
  );

  const tabRef = useRef<RoomTab>(initialTab);
  const setTab = useCallback(
    (next: RoomTab) => {
      const cur = tabRef.current;
      if (cur === next) return;
      tabRef.current = next;
      const y = scrollY.value;
      if (cur !== "chat") saved.current[cur] = y;
      if (next === "chat") {
        chatSV.value = withTiming(1, { duration: dur.fast });
      } else {
        chatSV.value = withTiming(0, { duration: dur.fast });
        // 已經收合：回到那段上次的位置（至少收合）；還沒收合：保持在原地
        const back = cur === "chat" ? (saved.current[next] ?? Math.min(y, collapseY)) : y >= collapseY ? Math.max(collapseY, saved.current[next] ?? collapseY) : y;
        requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: back, animated: false }));
      }
      setTabState(next);
      setVisited((v) => (v.has(next) ? v : new Set(v).add(next)));
    },
    [chatSV, collapseY, scrollRef, scrollY],
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    haptics.light();
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  /* ───────── 動畫 ───────── */
  const coverStyle = useAnimatedStyle(() => {
    const y = scrollY.value;
    if (y < 0) return { transform: [{ translateY: y / 2 }, { scale: 1 + -y / coverH }] };
    return { transform: [{ translateY: y * 0.5 }, { scale: 1 }] };
  });
  const tabsStyle = useAnimatedStyle(() => {
    const free = Math.max(barH, heroH - scrollY.value);
    return { transform: [{ translateY: interpolate(chatSV.value, [0, 1], [free, barH]) }] };
  });
  const barBg = useAnimatedStyle(() => ({
    opacity: Math.max(chatSV.value, interpolate(scrollY.value, [COLLAPSE_AT - 50, COLLAPSE_AT], [0, 1], Extrapolation.CLAMP)),
  }));
  const titleStyle = useAnimatedStyle(() => ({
    opacity: Math.max(chatSV.value, interpolate(scrollY.value, [COLLAPSE_AT - 20, COLLAPSE_AT + 20], [0, 1], Extrapolation.CLAMP)),
  }));
  const scrollHide = useAnimatedStyle(() => ({ opacity: 1 - chatSV.value }));
  const chatShow = useAnimatedStyle(() => ({ opacity: chatSV.value }));

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/rooms"));
  const goSettings = () => router.push({ pathname: "/room/[roomId]/settings", params: { roomId: room.id } } as Href);
  const goMission = () => router.push({ pathname: "/room/[roomId]/mission", params: { roomId: room.id } } as Href);
  const onSnap = useCallback(() => snapInRoom(room.id), [room.id]);
  const goTasks = useCallback(() => setTab("home"), [setTab]);

  const active = room.status === "active";
  const left = daysLeft(room.endDate);
  const notYet = daysUntilStart(room.startDate);
  const phase = journeyPhase(state, room);
  const admin = isAdmin(state, room.id);
  const dayLine = !active
    ? tr("room.journeyComplete")
    : phase.kind === "due"
      ? tr("room.dueDayLine", { overdue: phase.overdue })
      : notYet > 0
      ? tr("room.setsOffInDays", { notYet })
      : tr("room.day", { journeyDay: journeyDay(room.startDate, room.endDate), v: left !== null ? tr("room.daysLeft", { left }) : "" });

  const panes = useMemo(
    () => ({
      home: <HomeTab room={room} accent={colors.primary} onGoTasks={goTasks} onSnap={onSnap} tasks={<TasksTab room={room} accent={colors.primary} />} />,
      tasks: null,
      progress: <ProgressTab room={room} accent={colors.primary} />,
    }),
    [room, colors.primary, goTasks, onSnap],
  );

  const scrollTabs: RoomTab[] = ["home", "progress"];
  const contentMin = height - barH - TABS_H;

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <StatusBar style={collapsed ? "dark" : "light"} animated />
      <Animated.ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        scrollEnabled={tab !== "chat"}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={scrollHide}
        pointerEvents={tab === "chat" ? "none" : "auto"}
        contentContainerStyle={{ paddingBottom: insets.bottom + FAB_GAP + FAB_H + 24 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} progressViewOffset={barH} progressBackgroundColor={c.surface} />
        }
      >
        {/* 封面＋房間資訊 */}
        <View style={{ height: heroH }}>
          <Animated.View style={[{ height: coverH, overflow: "hidden" }, coverStyle]}>
            <CoverArt cover={room.cover} photo={room.coverPhoto} theme={room.theme} recyclingKey={room.id} iconSize={64} />
            <View style={styles.coverShade} pointerEvents="none" />
          </Animated.View>
          <View style={[styles.info, { height: INFO, backgroundColor: colors.bg }]}>
            <Text variant="title" numberOfLines={1} style={{ fontSize: 26, lineHeight: 32 }} accessibilityRole="header">
              {room.name}
            </Text>
            <View style={styles.infoRow}>
              <PressableScale haptic="light" onPress={goSettings} style={styles.stack} testID="room-members" accessibilityLabel={tr("room.members", { count: members.length })}>
                {members.slice(0, 5).map((m, i) => (
                  <Avatar key={m.userId} profile={m.profile} size={28} ring={colors.bg} style={i ? { marginLeft: -9 } : undefined} />
                ))}
                {members.length > 5 && (
                  <View style={[styles.more, { backgroundColor: c.surfaceMuted, borderColor: colors.bg }]}>
                    <Text variant="micro" color="textMuted">
                      +{members.length - 5}
                    </Text>
                  </View>
                )}
              </PressableScale>
              <Text variant="caption" color="textMuted" style={{ flex: 1 }} numberOfLines={1}>
                {dayLine}
              </Text>
              {active && (
                <PressableScale haptic="light" onPress={() => setStreakOpen(true)} style={[styles.streak, { backgroundColor: palette.sun100 }]} accessibilityLabel={tr("room.dayStreak", { streak })}>
                  <Text variant="caption" style={{ color: palette.sun700, fontWeight: "800" }}>
                    🔥 {streak}
                  </Text>
                </PressableScale>
              )}
            </View>
          </View>
        </View>
        <View style={{ height: TABS_H }} />

        <JourneyBanner room={room} phase={phase} admin={admin} />

        <View style={{ minHeight: contentMin }}>
          {scrollTabs.map((k) =>
            visited.has(k) ? (
              <View key={k} style={tab === k ? undefined : styles.hidden}>
                <Freeze freeze={tab !== k}>{panes[k as "home" | "tasks" | "progress"]}</Freeze>
              </View>
            ) : null,
          )}
        </View>
      </Animated.ScrollView>

      {/* 聊天：填滿 header 下面 */}
      {visited.has("chat") && (
        <Animated.View
          style={[styles.chat, { top: barH + TABS_H, backgroundColor: colors.bg }, chatShow]}
          pointerEvents={tab === "chat" ? "auto" : "none"}
          accessibilityElementsHidden={tab !== "chat"}
          importantForAccessibility={tab === "chat" ? "auto" : "no-hide-descendants"}
        >
          <Freeze freeze={tab !== "chat"}>
            <ChatTab room={room} accent={colors.primary} active={tab === "chat"} />
          </Freeze>
        </Animated.View>
      )}

      {/* 吸頂分段 */}
      <Animated.View style={[styles.tabs, { backgroundColor: colors.bg }, tabsStyle]}>
        <SegmentedTabs tabs={TABS} value={tab} onChange={setTab} accent={colors.primaryStrong} badges={{ chat: tab === "chat" ? 0 : unread }} />
      </Animated.View>

      {/* 頂列（返回、房名、⋯） */}
      <View style={[styles.bar, { height: barH, paddingTop: insets.top }]} pointerEvents="box-none">
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line }, barBg]} />
        <RoundIcon onPress={goBack} label={tr("common.back")} testID="room-back">
          <ChevronLeft size={24} color={c.text} strokeWidth={2.4} />
        </RoundIcon>
        <Animated.View style={[styles.barTitle, titleStyle]} pointerEvents="none">
          <Text variant="bodyStrong" numberOfLines={1}>
            {room.name}
          </Text>
        </Animated.View>
        <RoundIcon onPress={() => setMoreOpen(true)} label={tr("room.roomMenu")} testID="room-menu">
          <Ellipsis size={22} color={c.text} strokeWidth={2.4} />
        </RoundIcon>
      </View>

      {/* 拍一張 */}
      {active && (tab === "home" || tab === "tasks") && (
        <Animated.View entering={FadeIn.duration(dur.fast)} style={[styles.fab, { bottom: insets.bottom + FAB_GAP }, fabStyle]}>
          <PressableScale haptic="medium" onPress={onSnap} accessibilityLabel={tr("room.snapOne")} testID="room-snap" style={[styles.fabBtn, { backgroundColor: colors.primary }, shadow("float", colors.primaryStrong)]}>
            <Camera size={22} color="#fff" strokeWidth={2.4} />
            <Text variant="bodyStrong" style={{ color: "#fff" }}>
              {tr("room.snapOne")}
            </Text>
          </PressableScale>
        </Animated.View>
      )}

      <UndoBar bottom={70} />

      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)}>
        <Text variant="headline" numberOfLines={1} style={{ marginBottom: 12 }}>
          {room.name}
        </Text>
        <View style={{ gap: 8 }}>
          <MenuRow icon={<Settings size={20} color={c.text} />} label={tr("room.roomSettings")} onPress={() => (setMoreOpen(false), goSettings())} />
          {active && (
            <MenuRow
              icon={<Share2 size={20} color={c.text} />}
              label={tr("room.inviteFriends")}
              onPress={() => {
                setMoreOpen(false);
                void shareInvite(room);
              }}
            />
          )}
          <MenuRow icon={<Compass size={20} color={c.text} />} label={tr("room.whyWeStarted")} onPress={() => (setMoreOpen(false), goMission())} />
        </View>
      </Sheet>
      <StreakSheet roomId={room.id} open={streakOpen} onClose={() => setStreakOpen(false)} />
    </View>
  );
}

function RoundIcon({ onPress, label, children, testID }: { onPress: () => void; label: string; children: ReactNode; testID?: string }) {
  const { c } = useTheme();
  return (
    <PressableScale haptic="light" onPress={onPress} hitSlop={6} accessibilityLabel={label} testID={testID} style={[styles.roundIcon, { backgroundColor: c.surface }, shadow("press", c.shadow)]}>
      {children}
    </PressableScale>
  );
}

function MenuRow({ icon, label, onPress }: { icon: ReactNode; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <PressableScale haptic="light" scaleTo={0.98} onPress={onPress} accessibilityLabel={label} style={[styles.menuRow, { backgroundColor: c.surfaceMuted }]}>
      {icon}
      <Text variant="bodyStrong">{label}</Text>
    </PressableScale>
  );
}

function RoomSkeleton() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <Skeleton width="100%" height={COVER + insets.top} radius={0} />
      <View style={{ padding: 20, gap: 12 }}>
        <Skeleton width="60%" height={28} />
        <Skeleton width="40%" height={16} />
        <Skeleton width="100%" height={44} radius={radii.pill} style={{ marginTop: 12 }} />
        <View style={{ flexDirection: "row", gap: 12, marginTop: 12 }}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} width={56} height={56} radius={28} />
          ))}
        </View>
        <Skeleton width="100%" height={140} radius={radii.card} style={{ marginTop: 12 }} />
      </View>
    </View>
  );
}

function RoomMissing() {
  const { tr } = useT();
  const { c } = useTheme();
  return (
    <View style={[styles.root, styles.center, { backgroundColor: c.bg }]}>
      <Mascot mood="sleepy" size={120} />
      <Text variant="headline" style={{ marginTop: 14 }}>
        {tr("room.couldntFindThisRoom")}
      </Text>
      <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 4, paddingHorizontal: 40 }}>
        {tr("room.itMayHaveBeenDeleted")}
      </Text>
      <Button title={tr("room.backToJourneys")} onPress={() => router.dismissTo("/rooms" as Href)} style={{ marginTop: 22, alignSelf: "stretch", marginHorizontal: 40 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: "center", justifyContent: "center" },
  coverShade: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(10,30,60,0.12)" },
  info: { paddingHorizontal: 20, paddingTop: 14, gap: 8 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  stack: { flexDirection: "row", alignItems: "center" },
  more: { width: 28, height: 28, borderRadius: 14, marginLeft: -9, alignItems: "center", justifyContent: "center", borderWidth: 2 },
  streak: { height: 30, paddingHorizontal: 12, borderRadius: radii.pill, justifyContent: "center" },
  hidden: { display: "none" },
  chat: { position: "absolute", left: 0, right: 0, bottom: 0 },
  tabs: { position: "absolute", top: 0, left: 0, right: 0, height: TABS_H, paddingHorizontal: 16, paddingVertical: 8 },
  bar: { position: "absolute", top: 0, left: 0, right: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 },
  barTitle: { position: "absolute", left: 64, right: 64, bottom: 0, height: 52, alignItems: "center", justifyContent: "center" },
  roundIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  fab: { position: "absolute", right: 18 },
  fabBtn: { flexDirection: "row", alignItems: "center", gap: 8, height: FAB_H, paddingHorizontal: 20, borderRadius: radii.pill },
  menuRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, paddingHorizontal: 16, borderRadius: radii.lg },
});
