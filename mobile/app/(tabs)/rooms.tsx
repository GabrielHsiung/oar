import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronRight, Compass, Plus, Ticket, type LucideIcon } from "lucide-react-native";
import { selectState, selectStatus, useData, useRefresh } from "@/data/store";
import { TAB_BAR_HEIGHT } from "@/features/nav/TabBar";
import { buildRoomCards, type RoomCard } from "@/features/rooms/roomCards";
import { RoomPolaroid, RoomPolaroidSkeleton } from "@/features/rooms/RoomPolaroid";
import { haptics } from "@/lib/haptics";
import { router, type Href } from "expo-router";
import { palette, radii, shadow, space, useTheme } from "@/theme";
import { LinearGradient } from "expo-linear-gradient";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";

/**
 * 旅程牆：兩欄錯落的拍立得。資料來自 core selectors。
 * 兩欄是兩個一般的直向 flex 欄（不用 FlashList masonry：它先用估計高度擺位置，拍立得的照片用 aspectRatio
 * 撐高，量到的高度不準 → 下一張的膠帶蓋住上一張的房名）。旅程通常只有幾張到十幾張，直接 render 就好。
 * 點房間 → 原生房間頁；建立／邀請碼 → 原生建房精靈與加入；公開房間 → 原生探索頁（/explore）。
 */
export default function RoomsScreen() {
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const state = useData(selectState);
  const status = useData(selectStatus);
  const refresh = useRefresh();
  const [pulling, setPulling] = useState(false);
  const [showEnded, setShowEnded] = useState(false);

  const cards = useMemo(() => (state ? buildRoomCards(state) : null), [state]);
  const data = useMemo(() => (cards ? [...cards.active, ...(showEnded ? cards.ended : [])] : []), [cards, showEnded]);

  const onRefresh = useCallback(async () => {
    setPulling(true);
    haptics.light();
    await refresh();
    setPulling(false);
  }, [refresh]);

  // 依序浮現只在第一次（重新整理、回到這頁、FlashList 回收重用都不再做）
  const intro = useRef(true);
  useEffect(() => {
    if (!state) return;
    const t = setTimeout(() => (intro.current = false), 900);
    return () => clearTimeout(t);
  }, [state === null]); // eslint-disable-line react-hooks/exhaustive-deps

  const openRoom = useCallback((id: string) => router.push({ pathname: "/room/[roomId]", params: { roomId: id } } as Href), []);

  // 依序放進左右兩欄（左、右、左…，閱讀順序不變）；右欄整欄往下錯開，像隨手貼在牆上
  const columns = useMemo(() => {
    const cols: { item: RoomCard; index: number }[][] = [[], []];
    data.forEach((item, index) => cols[index % 2].push({ item, index }));
    return cols;
  }, [data]);

  // 別人正在計時（標題下的小字，和網頁一樣）
  const running = useMemo(() => {
    if (!state || !cards) return 0;
    const active = new Set(cards.active.map((c) => c.room.id));
    return state.sessions.filter((x) => x.status === "running" && x.userId !== state.currentUserId && active.has(x.roomId)).length;
  }, [state, cards]);

  const header = (
    <View style={styles.headerWrap}>
      <View style={styles.header}>
        <Mascot mood="wave" size={40} />
        <View style={{ flex: 1 }}>
          <Text variant="title" accessibilityRole="header">
            {tr("common.journeys")}
          </Text>
          {running > 0 && (
            <Text variant="caption" style={{ color: c.primaryPressed, fontWeight: "600" }} numberOfLines={1}>
              {tr("rooms.buddiesTiming", { count: running })}
            </Text>
          )}
        </View>
        <PressableScale onPress={() => router.push("/room/new" as Href)} haptic="light" scaleTo={0.94} accessibilityLabel={tr("rooms.startANewJourney")} style={[styles.create, shadow("card", palette.sea600)]} testID="rooms-create">
          <LinearGradient colors={[palette.sea400, palette.sea500, palette.sea600]} locations={[0, 0.55, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: radii.pill }]} />
          <Plus size={18} color="#fff" strokeWidth={2.8} />
          <Text variant="callout" style={{ color: "#fff", fontWeight: "800" }}>
            {tr("rooms.newRoom")}
          </Text>
        </PressableScale>
      </View>
      {/* 標題下的小膠囊：加入（邀請碼）、找新夥伴（探索公開房間）——和網頁版一樣 */}
      <View style={styles.chips}>
        <QuickChip icon={Ticket} tone="sun" label={tr("rooms.join")} onPress={() => router.push("/join" as Href)} testID="rooms-join" />
        <QuickChip icon={Compass} tone="leaf" label={tr("rooms.findNewBuddies")} onPress={() => router.navigate("/explore" as Href)} testID="rooms-explore" />
      </View>
    </View>
  );

  const footer = cards ? (
    <View style={styles.footer}>
      {cards.ended.length > 0 && (
        <PressableScale
          onPress={() => setShowEnded((v) => !v)}
          testID="rooms-toggle-ended"
          haptic="select"
          accessibilityLabel={showEnded ? tr("rooms.hideFinishedJourneys") : tr("rooms.finishedJourneys", { count: cards.ended.length })}
          style={[styles.endedRow, { backgroundColor: c.surface }]}
        >
          <Text variant="callout" color="textMuted">
            {showEnded ? tr("rooms.hideFinishedJourneys") : tr("rooms.finishedJourneys", { count: cards.ended.length })}
          </Text>
          <ChevronRight size={18} color={c.textMuted} style={{ transform: [{ rotate: showEnded ? "-90deg" : "90deg" }] }} />
        </PressableScale>
      )}
      <ActionRow icon={Compass} tone="leaf" title={tr("rooms.findNewBuddies")} line={tr("rooms.browsePublicRooms")} onPress={() => router.navigate("/explore" as Href)} testID="rooms-explore-footer" />
    </View>
  ) : null;

  return (
    <Screen>
      {!state ? (
        <View style={{ flex: 1 }}>
          {header}
          <View style={styles.skeletonGrid}>
            {[0, 1].map((col) => (
              <View key={col} style={[styles.skeletonCol, col === 1 && { marginTop: 28 }]}>
                <RoomPolaroidSkeleton seed={`s${col}a`} />
                <RoomPolaroidSkeleton seed={`s${col}b`} />
              </View>
            ))}
          </View>
          <Text variant="caption" color="textMuted" align="center">
            {tr("rooms.paipaiIsWarmingUp")}
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: space.md, paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 32 }}
          refreshControl={<RefreshControl refreshing={pulling} onRefresh={onRefresh} tintColor={palette.sea500} colors={[palette.sea500]} progressBackgroundColor={c.surface} />}
          showsVerticalScrollIndicator={false}
          testID="rooms-wall"
        >
          {header}
          {data.length === 0 ? (
            <Empty onCreate={() => router.push("/room/new" as Href)} onJoin={() => router.push("/join" as Href)} />
          ) : (
            <View style={styles.grid}>
              {columns.map((col, ci) => (
                <View key={ci} style={[styles.col, ci === 1 && { paddingTop: 28 }]}>
                  {col.map(({ item, index }) => (
                    <Animated.View key={item.room.id} entering={intro.current && index < 6 ? FadeInDown.delay(index * 30).springify().damping(18) : undefined}>
                      <RoomPolaroid card={item} onPress={openRoom} />
                    </Animated.View>
                  ))}
                </View>
              ))}
            </View>
          )}
          {footer}
        </ScrollView>
      )}
      {status === "error" && state && (
        <Animated.View entering={FadeIn} style={[styles.offline, { top: insets.top + 6, backgroundColor: c.surface }]} pointerEvents="none">
          <Text variant="caption" color="textMuted">
            {tr("rooms.connectionsShakyShowingYourJourneys")}
          </Text>
        </Animated.View>
      )}

    </Screen>
  );
}

function Empty({ onCreate, onJoin }: { onCreate: () => void; onJoin: () => void }) {
  const { tr } = useT();
  return (
    <Animated.View entering={FadeIn.duration(360)} style={styles.empty}>
      <Mascot mood="wave" size={120} />
      <Text variant="headline" align="center" style={{ marginTop: 16 }}>
        {tr("rooms.noJourneysYet")}
      </Text>
      <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 6 }}>
        {tr("rooms.getAFewFriendsAnd2")}
      </Text>
      <View style={styles.emptyButtons}>
        <Button title={tr("rooms.create")} onPress={onCreate} style={{ flex: 1 }} testID="rooms-empty-create" />
        <Button title={tr("rooms.iHaveAnInviteCode")} variant="secondary" onPress={onJoin} style={{ flex: 1 }} testID="rooms-empty-join" />
      </View>
    </Animated.View>
  );
}

const TONES = {
  sea: { bg: palette.sea50, fg: palette.sea600 },
  sun: { bg: palette.sun100, fg: palette.sun700 },
  leaf: { bg: palette.leaf50, fg: palette.leaf600 },
} as const;

function QuickChip({ icon: Icon, tone, label, onPress, testID }: { icon: LucideIcon; tone: keyof typeof TONES; label: string; onPress: () => void; testID: string }) {
  const t = TONES[tone];
  return (
    <PressableScale onPress={onPress} haptic="light" scaleTo={0.94} accessibilityLabel={label} style={[styles.chip, { backgroundColor: t.bg }]} testID={testID}>
      <Icon size={16} color={t.fg} strokeWidth={2.5} />
      <Text variant="callout" style={{ color: t.fg, fontWeight: "800" }}>
        {label}
      </Text>
    </PressableScale>
  );
}

function ActionRow({ icon: Icon, tone, title, line, onPress, testID }: { icon: LucideIcon; tone: keyof typeof TONES; title: string; line: string; onPress: () => void; testID?: string }) {
  const { c } = useTheme();
  const t = TONES[tone];
  return (
    <PressableScale onPress={onPress} accessibilityLabel={title} scaleTo={0.98} testID={testID}>
      <Card style={styles.action}>
        <View style={[styles.actionIcon, { backgroundColor: t.bg }]}>
          <Icon size={22} color={t.fg} strokeWidth={2.4} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">{title}</Text>
          <Text variant="caption" color="textMuted">
            {line}
          </Text>
        </View>
        <ChevronRight size={20} color={c.textFaint} />
      </Card>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  headerWrap: { paddingHorizontal: space.sm, paddingTop: 10, paddingBottom: 14 },
  header: { flexDirection: "row", alignItems: "center", gap: 10 },
  create: { height: 44, paddingLeft: 12, paddingRight: 16, borderRadius: radii.pill, flexDirection: "row", alignItems: "center", gap: 4, overflow: "hidden" },
  chips: { flexDirection: "row", gap: 8, marginTop: 12 },
  chip: { height: 40, paddingHorizontal: 14, borderRadius: radii.pill, flexDirection: "row", alignItems: "center", gap: 6 },
  skeletonGrid: { flexDirection: "row", paddingHorizontal: space.md },
  skeletonCol: { flex: 1 },
  grid: { flexDirection: "row", alignItems: "flex-start" },
  col: { flex: 1, minWidth: 0 },
  footer: { paddingHorizontal: space.sm, paddingTop: 8, gap: 12 },
  endedRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, height: 48, borderRadius: radii.lg },
  empty: { alignItems: "center", paddingTop: 48, paddingHorizontal: space.xl },
  emptyButtons: { flexDirection: "row", gap: 10, marginTop: 24, alignSelf: "stretch" },
  action: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14 },
  actionIcon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  offline: { position: "absolute", alignSelf: "center", paddingHorizontal: 14, paddingVertical: 6, borderRadius: radii.pill },
});
