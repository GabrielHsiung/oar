/**
 * 相機頁上方「要拍給哪個旅程」：像 IG 限時動態一樣的一排圓形房間泡泡（網頁 SnapScreen 的 RoomBubble 原生版）。
 * - 選中的房間：陽光黃環＋粗體名字；點別的房間＝切換（任務轉盤跟著換成那個房間的任務）。
 * - 我正在那個房間計時：右下 ⏱ 小章；計時中點別的房間 → onLocked（提示抵達之後才能換）。
 * - 今天有朋友的新照片：右上藍點。
 * - 最後一顆虛線「＋」：建立／加入／找新夥伴（onAdd）。
 * 封面：那個房間最新的照片 → 房間封面照片 → 主題插畫。
 */
import { memo, useEffect, useMemo, useRef } from "react";
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from "react-native";
import { Plus } from "lucide-react-native";
import { todayKey } from "@paipai/core/dates";
import { snapFeed } from "@paipai/core/selectors";
import type { PrototypeState, Room } from "@paipai/core/types";
import { CoverArt } from "@/features/room/CoverArt";
import { palette, useTheme } from "@/theme";
import { PressableScale } from "@/ui/PressableScale";
import { Skeleton } from "@/ui/Skeleton";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";

interface Bubble {
  room: Room;
  photo: string | null;
  fresh: boolean;
}

export const RoomBubbles = memo(function RoomBubbles({
  state,
  rooms,
  currentId,
  liveRoomId,
  height,
  loading,
  onPick,
  onAdd,
}: {
  state: PrototypeState | null;
  rooms: Room[];
  currentId: string | null;
  /** 我正在計時的房間 */
  liveRoomId: string | null;
  height: number;
  loading: boolean;
  onPick: (roomId: string) => void;
  onAdd: () => void;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const compact = height < 76;
  const size = compact ? 46 : 56;
  const cell = size + 18;

  const bubbles = useMemo<Bubble[]>(() => {
    if (!state) return [];
    const today = todayKey();
    return rooms.map((room) => {
      const feed = snapFeed(state, room.id);
      return {
        room,
        photo: feed[0]?.photo ?? room.coverPhoto ?? null,
        fresh: feed.some((p) => p.date === today && p.userId !== state.currentUserId),
      };
    });
  }, [state, rooms]);

  // 選中的泡泡捲到看得到的地方
  const scroll = useRef<ScrollViewInstance>(null);
  const index = bubbles.findIndex((b) => b.room.id === currentId);
  useEffect(() => {
    if (index > 2) scroll.current?.scrollTo({ x: Math.max(0, (index - 1) * cell), animated: true });
  }, [index, cell]);

  if (loading) {
    return (
      <View style={[styles.row, { height }]}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={[styles.cell, { width: cell }]}>
            <Skeleton width={size} height={size} radius={size} />
          </View>
        ))}
      </View>
    );
  }

  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ height, flexGrow: 0 }}
      contentContainerStyle={styles.row}
      accessibilityRole="radiogroup"
      accessibilityLabel={tr("camera.whichJourneyIsThisFor")}
      testID="camera-rooms"
    >
      {bubbles.map(({ room, photo, fresh }) => {
        const on = room.id === currentId;
        const live = room.id === liveRoomId;
        return (
          <PressableScale
            key={room.id}
            onPress={() => onPick(room.id)}
            haptic={false}
            scaleTo={0.9}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={live ? tr("camera.roomBubbleLive", { name: room.name }) : room.name}
            style={[styles.cell, { width: cell }]}
            testID={`camera-room-${room.id}`}
          >
            <View style={[styles.ring, { width: size + 8, height: size + 8, borderRadius: size, borderColor: on ? palette.sun400 : "transparent" }]}>
              <View style={[styles.circle, { width: size, height: size, borderRadius: size, borderColor: c.bg }]}>
                <CoverArt cover={room.cover} photo={photo} theme={room.theme} recyclingKey={`bubble-${room.id}`} iconSize={size * 0.42} />
              </View>
              {live && (
                <View style={[styles.live, { borderColor: c.bg }]}>
                  <Text style={styles.liveIcon} allowFontScaling={false}>
                    ⏱️
                  </Text>
                </View>
              )}
              {fresh && !on && <View style={[styles.fresh, { borderColor: c.bg }]} />}
            </View>
            {!compact || on ? (
              <Text variant="micro" numberOfLines={1} style={[styles.name, { color: on ? c.text : c.textMuted, fontWeight: on ? "800" : "600" }]}>
                {room.name}
              </Text>
            ) : null}
          </PressableScale>
        );
      })}
      <PressableScale onPress={onAdd} haptic="light" scaleTo={0.9} accessibilityLabel={tr("camera.addJourney")} style={[styles.cell, { width: cell }]} testID="camera-room-add">
        <View style={[styles.ring, { width: size + 8, height: size + 8, borderRadius: size, borderColor: "transparent" }]}>
          <View style={[styles.add, { width: size, height: size, borderRadius: size, borderColor: c.textFaint }]}>
            <Plus size={size * 0.38} color={c.textMuted} strokeWidth={2.4} />
          </View>
        </View>
        {!compact && (
          <Text variant="micro" numberOfLines={1} style={[styles.name, { color: c.textMuted }]}>
            {tr("camera.addJourneyShort")}
          </Text>
        )}
      </PressableScale>
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8 },
  cell: { alignItems: "center", justifyContent: "center", gap: 3 },
  ring: { borderWidth: 3, alignItems: "center", justifyContent: "center" },
  circle: { overflow: "hidden", borderWidth: 2, backgroundColor: palette.sea50 },
  add: { borderWidth: 2, borderStyle: "dashed", alignItems: "center", justifyContent: "center" },
  live: { position: "absolute", right: -3, bottom: -3, width: 22, height: 22, borderRadius: 11, backgroundColor: palette.coral400, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  liveIcon: { fontSize: 11, lineHeight: 14 },
  fresh: { position: "absolute", right: 1, top: 1, width: 13, height: 13, borderRadius: 7, backgroundColor: palette.sea500, borderWidth: 2 },
  name: { fontSize: 11, maxWidth: 70 },
});
