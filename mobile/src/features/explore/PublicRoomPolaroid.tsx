/**
 * 探索頁的一張公開房間拍立得（和旅程牆同一套語彙）：微歪（依 id 固定）、紙膠帶、插畫封面、
 * 左上目標類型小貼紙、右上我的狀態貼紙（已加入／申請中／可再申請／已滿員）、相紙下緣房名＋人數＋倒數＋房主。
 * 按下轉正放大（UI 執行緒）。
 */
import { memo } from "react";
import { StyleSheet, View } from "react-native";
import type { PublicRoom } from "@paipai/core/types";
import { CoverIllustration } from "@/features/room/CoverArt";
import { seeded } from "@/features/rooms/RoomPolaroid";
import { palette, radii, shadow, tapes, useTheme } from "@/theme";
import { PressableScale } from "@/ui/PressableScale";
import { Skeleton } from "@/ui/Skeleton";
import { Text } from "@/ui/Text";
import { GOAL_TYPE_INFO, STATUS_STICKER, countdownText, exploreStatus } from "./meta";
import { useT } from "@/i18n";

const STICKER_TONE = {
  leaf: { bg: palette.leaf500, fg: palette.white },
  sun: { bg: palette.sun400, fg: palette.ink900 },
  coral: { bg: palette.coral100, fg: palette.coral700 },
  sand: { bg: palette.sand200, fg: palette.ink700 },
} as const;

export const PublicRoomPolaroid = memo(function PublicRoomPolaroid({ room, onOpen }: { room: PublicRoom; onOpen: (id: string) => void }) {
  const { tr } = useT();
  const { c } = useTheme();
  const tilt = seeded(room.id) * 2.5;
  const tape = tapes[Math.abs(Math.round(seeded(room.id, 7) * 10)) % tapes.length];
  const status = exploreStatus(room);
  const sticker = status === "open" ? null : STATUS_STICKER[status];
  const goal = GOAL_TYPE_INFO[room.goalType];
  // 照片比例依 id 微調（1：1 或 4：5），兩欄才會錯落
  const tall = seeded(room.id, 3) > 0.2;
  const full = status === "full";
  const left = Math.max(0, room.memberLimit - room.memberCount);

  return (
    <PressableScale
      onPress={() => onOpen(room.id)}
      testID={`explore-room-${room.id}`}
      scaleTo={1.02}
      tilt={tilt}
      haptic="light"
      accessibilityLabel={tr("explore.people", { name: room.name, memberCount: room.memberCount, memberLimit: room.memberLimit, countdownText: countdownText(room), v: sticker ? tr("explore.commaLabel", { label: sticker.label }) : "" })}
      accessibilityHint={tr("explore.takeALookAtThis")}
      style={styles.wrap}
    >
      <View style={[styles.paper, { backgroundColor: c.paper }, shadow("float", c.shadow)]}>
        <View style={[styles.photo, { aspectRatio: tall ? 0.82 : 1 }]}>
          <CoverIllustration cover={room.cover} iconSize={40} />
          <View style={[styles.goal, { backgroundColor: "rgba(255,255,255,0.92)" }]}>
            <Text style={{ fontSize: 15, lineHeight: 19 }}>{goal.emoji}</Text>
          </View>
          {sticker && (
            <View style={[styles.sticker, { backgroundColor: STICKER_TONE[sticker.tone].bg }]}>
              <Text variant="micro" style={{ color: STICKER_TONE[sticker.tone].fg }}>
                {sticker.label}
              </Text>
            </View>
          )}
          {!full && status === "open" && left <= 2 && (
            <View style={[styles.hot, { backgroundColor: c.surface }]}>
              <Text variant="micro" style={{ color: palette.coral700 }}>
                {tr("explore.onlySpotsLeft", { left })}</Text>
            </View>
          )}
        </View>
        <View style={styles.caption}>
          <Text variant="bodyStrong" numberOfLines={2} style={{ fontSize: 15, lineHeight: 21 }}>
            {room.name}
          </Text>
          {!!room.description && (
            <Text variant="caption" color="textMuted" numberOfLines={2}>
              {room.description}
            </Text>
          )}
          <View style={styles.meta}>
            <Text variant="micro" tabular style={{ color: full ? c.textMuted : palette.sea600 }}>
              👥 {room.memberCount}/{room.memberLimit}
            </Text>
            <Text variant="micro" color="textMuted" numberOfLines={1} style={{ flexShrink: 1, fontWeight: "600" }}>
              {countdownText(room)}
            </Text>
          </View>
          {!!room.ownerName && (
            <Text variant="micro" color="textFaint" numberOfLines={1} style={{ fontWeight: "600" }}>
              👑 {room.ownerName}
            </Text>
          )}
        </View>
      </View>
      <View pointerEvents="none" style={[styles.tape, { backgroundColor: tape, transform: [{ rotate: `${-tilt * 1.6 - 3}deg` }] }]} />
    </PressableScale>
  );
});

/** 骨架：也是歪的拍立得（高度錯落） */
export function PublicRoomSkeleton({ seed }: { seed: string }) {
  const { c } = useTheme();
  const tilt = seeded(seed) * 2.5;
  return (
    <View style={[styles.wrap, { transform: [{ rotate: `${tilt}deg` }] }]}>
      <View style={[styles.paper, { backgroundColor: c.paper }, shadow("card", c.shadow)]}>
        <Skeleton width="100%" height={undefined} radius={3} style={{ aspectRatio: seeded(seed, 3) > 0.2 ? 0.82 : 1 }} />
        <View style={styles.caption}>
          <Skeleton width="75%" height={14} />
          <Skeleton width="95%" height={11} style={{ marginTop: 6 }} />
          <Skeleton width="45%" height={11} style={{ marginTop: 8 }} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 8, paddingTop: 10, paddingBottom: 20 },
  paper: { borderRadius: 6, padding: 8, paddingBottom: 4 },
  photo: { borderRadius: 3, overflow: "hidden" },
  caption: { paddingHorizontal: 2, paddingTop: 10, paddingBottom: 8, gap: 4 },
  meta: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 },
  goal: { position: "absolute", top: 8, left: 8, width: 30, height: 30, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  sticker: { position: "absolute", top: 8, right: 8, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radii.pill, transform: [{ rotate: "6deg" }] },
  hot: { position: "absolute", bottom: 8, left: 8, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radii.pill },
  tape: { position: "absolute", top: 2, alignSelf: "center", width: 64, height: 20, borderRadius: 2 },
});
