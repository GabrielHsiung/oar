import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshControl, StyleSheet, View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronRight, Compass, Plus, Ticket, type LucideIcon } from "lucide-react-native";
import { selectState, selectStatus, useData, useRefresh } from "@/data/store";
import { TAB_BAR_HEIGHT } from "@/features/nav/TabBar";
import { buildRoomCards, type RoomCard } from "@/features/rooms/roomCards";
import { RoomPolaroid, RoomPolaroidSkeleton } from "@/features/rooms/RoomPolaroid";
import { haptics } from "@/lib/haptics";
import { router, type Href } from "expo-router";
import { palette, radii, space, useTheme } from "@/theme";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Screen } from "@/ui/Screen";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";

/**
 * 旅程牆：兩欄錯落的拍立得（FlashList v2 masonry）。資料來自 core selectors。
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
  const [actions, setActions] = useState(false);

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

  const renderItem = useCallback(
    ({ item, index }: { item: RoomCard; index: number }) => (
      // 右欄第一張往下錯開，像隨手貼在牆上
      <Animated.View entering={intro.current && index < 6 ? FadeInDown.delay(index * 30).springify().damping(18) : undefined} style={index === 1 ? { marginTop: 28 } : undefined}>
        <RoomPolaroid card={item} onPress={openRoom} />
      </Animated.View>
    ),
    [openRoom],
  );

  const header = (
    <View style={styles.header}>
      <Text variant="title" accessibilityRole="header">
        {tr("common.journeys")}
      </Text>
      <PressableScale onPress={() => setActions(true)} accessibilityLabel={tr("rooms.newJourney")} style={[styles.plus, { backgroundColor: c.primarySoft }]}>
        <Plus size={24} color={c.primaryPressed} strokeWidth={2.6} />
      </PressableScale>
    </View>
  );

  const footer = cards ? (
    <View style={styles.footer}>
      {cards.ended.length > 0 && (
        <PressableScale
          onPress={() => setShowEnded((v) => !v)}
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
      <ActionRow icon={Compass} tone="leaf" title={tr("rooms.findNewBuddies")} line={tr("rooms.browsePublicRooms")} onPress={() => router.push("/explore" as Href)} />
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
        <FlashList
          data={data}
          masonry
          numColumns={2}
          keyExtractor={(r) => r.room.id}
          renderItem={renderItem}
          ListHeaderComponent={header}
          ListFooterComponent={footer}
          ListEmptyComponent={<Empty onCreate={() => router.push("/room/new" as Href)} onJoin={() => router.push("/join" as Href)} />}
          contentContainerStyle={{ paddingHorizontal: space.md, paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 32 }}
          refreshControl={<RefreshControl refreshing={pulling} onRefresh={onRefresh} tintColor={palette.sea500} colors={[palette.sea500]} progressBackgroundColor={c.surface} />}
          showsVerticalScrollIndicator={false}
        />
      )}
      {status === "error" && state && (
        <Animated.View entering={FadeIn} style={[styles.offline, { top: insets.top + 6, backgroundColor: c.surface }]} pointerEvents="none">
          <Text variant="caption" color="textMuted">
            {tr("rooms.connectionsShakyShowingYourJourneys")}
          </Text>
        </Animated.View>
      )}

      <Sheet open={actions} onClose={() => setActions(false)}>
        <Text variant="headline" style={{ marginBottom: 12 }}>
          {tr("rooms.newJourney")}
        </Text>
        <View style={{ gap: 10 }}>
          <ActionRow icon={Plus} tone="sea" title={tr("rooms.startANewJourney")} line={tr("rooms.getAFewFriendsAnd")} onPress={() => (setActions(false), router.push("/room/new" as Href))} />
          <ActionRow icon={Ticket} tone="sun" title={tr("common.enterInviteCode")} line={tr("rooms.the6CharacterCodeFrom")} onPress={() => (setActions(false), router.push("/join" as Href))} />
          <ActionRow icon={Compass} tone="leaf" title={tr("rooms.browsePublicRooms")} line={tr("rooms.findNewBuddies")} onPress={() => (setActions(false), router.push("/explore" as Href))} />
        </View>
      </Sheet>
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
        <Button title={tr("rooms.create")} onPress={onCreate} style={{ flex: 1 }} />
        <Button title={tr("rooms.iHaveAnInviteCode")} variant="secondary" onPress={onJoin} style={{ flex: 1 }} />
      </View>
    </Animated.View>
  );
}

const TONES = {
  sea: { bg: palette.sea50, fg: palette.sea600 },
  sun: { bg: palette.sun100, fg: palette.sun700 },
  leaf: { bg: palette.leaf50, fg: palette.leaf600 },
} as const;

function ActionRow({ icon: Icon, tone, title, line, onPress }: { icon: LucideIcon; tone: keyof typeof TONES; title: string; line: string; onPress: () => void }) {
  const { c } = useTheme();
  const t = TONES[tone];
  return (
    <PressableScale onPress={onPress} accessibilityLabel={title} scaleTo={0.98}>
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
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.sm, paddingTop: 10, paddingBottom: 6 },
  plus: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  skeletonGrid: { flexDirection: "row", paddingHorizontal: space.md },
  skeletonCol: { flex: 1 },
  footer: { paddingHorizontal: space.sm, paddingTop: 8, gap: 12 },
  endedRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, height: 48, borderRadius: radii.lg },
  empty: { alignItems: "center", paddingTop: 48, paddingHorizontal: space.xl },
  emptyButtons: { flexDirection: "row", gap: 10, marginTop: 24, alignSelf: "stretch" },
  action: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14 },
  actionIcon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  offline: { position: "absolute", alignSelf: "center", paddingHorizontal: 14, paddingVertical: 6, borderRadius: radii.pill },
});
