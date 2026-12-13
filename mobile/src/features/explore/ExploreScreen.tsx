/**
 * 公開房間 `/explore`（RN-UX §2.2，原生 push）：找到一起前進的夥伴。
 *
 * - 上：大標＋搜尋（房名、說明、使命、初衷、房主）＋篩選膠囊（全部／有空位／快要出發／清單裡有的目標類型）。
 * - 中：兩欄錯落的拍立得（和旅程牆同一套語彙；依估計高度分欄，不會一邊長一邊短）。第一次出現依序浮現。
 * - 點一張 → RoomPreviewSheet（說明、目標、申請加入／取消申請／進房間）。
 * - 同時參加的旅程到上限 → RoomLimitSheet（升級 Plus／先封存一個），不讓人填完才被擋。
 * - 狀態：第一次載入＝歪的拍立得骨架；沒網路＝海豹＋「連上網路才看得到公開房間」；沒有房間／搜尋不到＝各自的空狀態。
 * - 申請中 → 已加入：Success 觸感＋Toast「已加入「讀經小組」！」。下拉重整（原生 RefreshControl）。
 * - 深連結 /explore?room=<id>：直接打開那個房間的預覽。
 * 列表通常幾十筆，用 Animated.ScrollView 兩欄（頂列跟著捲動在 UI 執行緒淡入）；不用 FlashList。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from "react-native";
import { router, useLocalSearchParams, type Href } from "expo-router";
import Animated, { FadeIn, FadeInDown, LinearTransition, useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Plus, Search, X } from "lucide-react-native";
import { canJoinAnotherRoom } from "@paipai/core/plans";
import type { PublicRoom } from "@paipai/core/types";
import { selectState, useData } from "@/data/store";
import { RoomLimitSheet } from "@/features/room/PlusSheets";
import { TAB_BAR_HEIGHT } from "@/features/nav/TabBar";
import { seeded } from "@/features/rooms/RoomPolaroid";
import { haptics } from "@/lib/haptics";
import { palette, radii, shadow, space, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { PAGE_HEADER_H, PageHeader } from "@/ui/PageHeader";
import { PressableScale } from "@/ui/PressableScale";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { filtersFor, matchesFilter, matchesQuery, type ExploreFilter } from "./meta";
import { PublicRoomPolaroid, PublicRoomSkeleton } from "./PublicRoomPolaroid";
import { RoomPreviewSheet } from "./RoomPreviewSheet";
import { usePublicRooms } from "./usePublicRooms";
import { useT } from "@/i18n";

/** 估計卡片高度（分欄用；不用量版面，第一次就排好） */
function estimate(r: PublicRoom, colW: number) {
  const photo = colW / (seeded(r.id, 3) > 0.2 ? 0.82 : 1);
  return photo + 70 + (r.description ? 34 : 0) + (r.name.length > 9 ? 20 : 0) + (r.ownerName ? 16 : 0);
}

export function ExploreScreen({ inTab = false }: { inTab?: boolean } = {}) {
  const { tr, locale } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const toast = useToast();
  const params = useLocalSearchParams<{ room?: string }>();
  const state = useData(selectState);
  const { rooms, refresh, online } = usePublicRooms({
    onApproved: (r) => {
      haptics.success();
      toast(tr("explore.youreIn", { name: r.name }));
    },
    onRejected: (r) => toast(tr("explore.didntAcceptYourRequestThis", { name: r.name })),
  });
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ExploreFilter>("all");
  const [openId, setOpenId] = useState<string | null>(params.room ?? null);
  const [sheet, setSheet] = useState(!!params.room);
  const [limit, setLimit] = useState(false);
  const [pulling, setPulling] = useState(false);
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });

  const filters = useMemo(() => filtersFor(rooms ?? []), [rooms, locale]);
  useEffect(() => {
    if (!filters.some((f) => f.key === filter)) setFilter("all");
  }, [filters, filter]);
  const list = useMemo(() => rooms?.filter((r) => matchesQuery(r, query) && matchesFilter(r, filter)) ?? null, [rooms, query, filter]);
  const selected = rooms?.find((r) => r.id === openId) ?? null;

  // 兩欄：依估計高度放進比較短的那一欄
  const colW = (width - space.md * 2) / 2 - 16;
  const columns = useMemo(() => {
    const cols: PublicRoom[][] = [[], []];
    const h = [0, 28];
    for (const r of list ?? []) {
      const i = h[0] <= h[1] ? 0 : 1;
      cols[i].push(r);
      h[i] += estimate(r, colW);
    }
    return cols;
  }, [list, colW]);

  // 依序浮現只在第一次有資料時
  const intro = useRef(true);
  useEffect(() => {
    if (!rooms) return;
    const t = setTimeout(() => (intro.current = false), 900);
    return () => clearTimeout(t);
  }, [rooms === null]); // eslint-disable-line react-hooks/exhaustive-deps

  const onRefresh = useCallback(async () => {
    setPulling(true);
    haptics.light();
    await Promise.all([refresh(), new Promise((r) => setTimeout(r, 400))]);
    setPulling(false);
  }, [refresh]);

  const open = useCallback((id: string) => {
    setOpenId(id);
    setSheet(true);
  }, []);

  const onLimit = useCallback(() => {
    setSheet(false);
    setTimeout(() => setLimit(true), 220);
  }, []);

  const limitInfo = state ? canJoinAnotherRoom(state) : null;
  const searching = !!query.trim() || filter !== "all";

  return (
    <Screen edges={[]}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + (inTab ? 10 : PAGE_HEADER_H), paddingBottom: insets.bottom + 40 + (inTab ? TAB_BAR_HEIGHT : 0) }}
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={onRefresh} tintColor={palette.sea500} colors={[palette.sea500]} progressBackgroundColor={c.surface} progressViewOffset={insets.top + (inTab ? 10 : PAGE_HEADER_H)} />}
      >
        <View style={styles.head}>
          <Text variant="title" accessibilityRole="header">
            {tr("explore.publicRooms")}
          </Text>
          <Text variant="callout" color="textMuted" style={{ marginTop: 2 }}>
            {tr("explore.findBuddiesToMoveForward")}
          </Text>
        </View>

        <View style={[styles.search, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
          <Search size={20} color={c.textFaint} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={tr("explore.searchNamesDescriptionsMissions")}
            placeholderTextColor={c.textFaint}
            selectionColor={c.primary}
            cursorColor={c.primary}
            returnKeyType="search"
            autoCorrect={false}
            style={[styles.searchInput, { color: c.text }]}
            accessibilityLabel={tr("explore.searchPublicRooms")}
            testID="explore-search"
          />
          {!!query && (
            <PressableScale haptic="select" onPress={() => setQuery("")} hitSlop={8} accessibilityLabel={tr("explore.clearSearch")} style={styles.clear}>
              <X size={18} color={c.textMuted} />
            </PressableScale>
          )}
        </View>

        {rooms && rooms.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters} keyboardShouldPersistTaps="handled">
            {filters.map((f) => {
              const on = f.key === filter;
              return (
                <PressableScale
                  key={f.key}
                  haptic={on ? false : "select"}
                  scaleTo={0.95}
                  onPress={() => setFilter(f.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={f.label}
                  testID={`explore-filter-${f.key}`}
                  style={[styles.chip, { backgroundColor: on ? c.text : c.surface }, !on && shadow("press", c.shadow)]}
                >
                  <Text variant="caption" style={{ color: on ? c.bg : c.text, fontWeight: on ? "800" : "600" }}>
                    {f.label}
                  </Text>
                </PressableScale>
              );
            })}
          </ScrollView>
        )}

        {limitInfo && !limitInfo.ok && rooms && rooms.length > 0 && (
          <PressableScale haptic="light" scaleTo={0.98} onPress={() => setLimit(true)} style={[styles.limit, { backgroundColor: palette.sun100 }]} accessibilityLabel={tr("explore.youveHitYourJourneyLimit")}>
            <Text style={{ fontSize: 20 }}>✨</Text>
            <Text variant="caption" style={{ flex: 1, color: palette.sun700, fontWeight: "700" }}>
              {tr("explore.youreInJourneysFreeLimit", { used: limitInfo.used, max: limitInfo.max })}</Text>
          </PressableScale>
        )}

        {list === null ? (
          online ? (
            <View style={styles.cols} accessibilityLabel={tr("common.loading")} accessibilityState={{ busy: true }}>
              {[0, 1].map((col) => (
                <View key={col} style={[styles.col, col === 1 && { marginTop: 28 }]}>
                  <PublicRoomSkeleton seed={`e${col}a`} />
                  <PublicRoomSkeleton seed={`e${col}b`} />
                </View>
              ))}
            </View>
          ) : (
            <Empty mood="sleepy" title={tr("explore.noInternetRightNow")} body={tr("explore.connectToSeePublicRooms")} />
          )
        ) : list.length === 0 ? (
          !online ? (
            <Empty mood="sleepy" title={tr("explore.noInternetRightNow")} body={tr("explore.connectToSeePublicRooms2")} />
          ) : searching ? (
            <Empty mood="wow" title={query.trim() ? tr("explore.nothingFoundFor", { trim: query.trim() }) : tr("explore.noRoomsInThisCategory")} body={tr("explore.tryADifferentKeywordOr")} action={<Button title={tr("common.seeAll")} variant="secondary" onPress={() => (setQuery(""), setFilter("all"))} />} />
          ) : (
            <Empty
              mood="wave"
              title={tr("explore.noPublicRoomsYet")}
              body={tr("explore.startOneYourselfAndTurn")}
              action={<Button title={tr("explore.createARoom")} icon={<Plus size={18} color="#fff" />} onPress={() => router.push("/room/new" as Href)} />}
            />
          )
        ) : (
          <>
            <Text variant="caption" color="textMuted" tabular style={styles.count}>
              {searching ? tr("explore.foundRooms", { count: list.length }) : tr("explore.publicRooms2", { count: list.length })}
            </Text>
            <Animated.View layout={LinearTransition.duration(dur.base)} style={styles.cols}>
              {columns.map((col, ci) => (
                <View key={ci} style={[styles.col, ci === 1 && { marginTop: 28 }]}>
                  {col.map((r, i) => (
                    <Animated.View
                      key={r.id}
                      entering={intro.current && i < 4 ? FadeInDown.delay((i * 2 + ci) * 30).springify().damping(18) : FadeIn.duration(dur.fast)}
                      layout={LinearTransition.duration(dur.base)}
                    >
                      <PublicRoomPolaroid room={r} onOpen={open} />
                    </Animated.View>
                  ))}
                </View>
              ))}
            </Animated.View>
            <PressableScale haptic="light" scaleTo={0.98} onPress={() => router.push("/room/new" as Href)} style={[styles.own, { backgroundColor: c.surface }, shadow("card", c.shadow)]} accessibilityLabel={tr("explore.startYourOwnPublicRoom")} testID="explore-create">
              <Mascot mood="clap" size={48} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{tr("explore.nothingYouLikeStartYour")}</Text>
                <Text variant="caption" color="textMuted">
                  {tr("explore.pickShowInExploreWhen")}
                </Text>
              </View>
            </PressableScale>
          </>
        )}
      </Animated.ScrollView>

      <PageHeader title={tr("explore.publicRooms")} y={y} threshold={inTab ? 52 : 44} back={!inTab} />

      <RoomPreviewSheet room={selected} open={sheet && !!selected} onClose={() => setSheet(false)} onChanged={() => void refresh()} onLimit={onLimit} />
      <RoomLimitSheet open={limit} onClose={() => setLimit(false)} />
    </Screen>
  );
}

function Empty({ mood, title, body, action }: { mood: "sleepy" | "wow" | "wave"; title: string; body: string; action?: React.ReactNode }) {
  return (
    <Animated.View entering={FadeIn.duration(dur.slow)} style={styles.empty}>
      <Mascot mood={mood} size={112} />
      <Text variant="headline" align="center" style={{ marginTop: 14 }}>
        {title}
      </Text>
      <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 6 }}>
        {body}
      </Text>
      {action ? <View style={{ marginTop: 20, alignSelf: "stretch" }}>{action}</View> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: space.page, paddingTop: 4 },
  search: { marginHorizontal: space.md, marginTop: 16, height: 52, borderRadius: radii.lg, flexDirection: "row", alignItems: "center", paddingLeft: 16, paddingRight: 6, gap: 10 },
  searchInput: { flex: 1, fontSize: 16, height: 52, padding: 0 },
  clear: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  filters: { paddingHorizontal: space.md, paddingTop: 14, paddingBottom: 4, gap: 8 },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: radii.pill, alignItems: "center", justifyContent: "center" },
  limit: { marginHorizontal: space.md, marginTop: 12, padding: 12, borderRadius: radii.lg, flexDirection: "row", alignItems: "center", gap: 10 },
  count: { paddingHorizontal: space.page, marginTop: 14 },
  cols: { flexDirection: "row", alignItems: "flex-start", paddingHorizontal: space.md, marginTop: 4 },
  col: { flex: 1, minWidth: 0 },
  own: { marginHorizontal: space.md + 8, marginTop: 8, padding: 14, borderRadius: radii.card, flexDirection: "row", alignItems: "center", gap: 12 },
  empty: { alignItems: "center", paddingTop: 40, paddingHorizontal: space.xl },
});
