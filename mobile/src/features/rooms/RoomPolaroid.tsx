import { memo } from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { BookOpen, Code2, Footprints, Mountain, PenLine, Sailboat, type LucideIcon } from "lucide-react-native";
import type { CoverKey, MemberDayStatus } from "@paipai/core/types";
import { usePhotoSource } from "@/lib/photos";
import { palette, radii, shadow, tapes, useTheme } from "@/theme";
import { PressableScale } from "@/ui/PressableScale";
import { Skeleton } from "@/ui/Skeleton";
import { Text } from "@/ui/Text";
import { Avatar } from "@/ui/Avatar";
import type { RoomCard } from "./roomCards";
import { useT } from "@/i18n";

/** 依 id 算出固定的小數（-1..1）：同一張卡每次 render 角度都一樣 */
export function seeded(id: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 2000) / 1000 - 1;
}

const COVER_ICON: Record<CoverKey, LucideIcon> = {
  boat: Sailboat,
  book: BookOpen,
  run: Footprints,
  code: Code2,
  pen: PenLine,
  mountain: Mountain,
};

const COVER_SKY: Record<CoverKey, [string, string]> = {
  boat: [palette.sea100, palette.sea300],
  book: [palette.sun100, palette.sea100],
  run: [palette.leaf100, palette.sea100],
  code: [palette.sea50, palette.sea200],
  pen: [palette.sun100, "#ffe9c2"],
  mountain: [palette.sea100, palette.leaf100],
};

/** 沒有照片時的封面：依主題的天空漸層＋大圖示 */
function CoverFallback({ cover }: { cover: CoverKey }) {
  const Icon = COVER_ICON[cover] ?? Sailboat;
  const sky = COVER_SKY[cover] ?? COVER_SKY.boat;
  return (
    <LinearGradient colors={sky} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.center]}>
      <Icon size={44} color={palette.sea600} strokeWidth={1.8} opacity={0.55} />
    </LinearGradient>
  );
}

function TileImage({ card }: { card: RoomCard }) {
  const ref = card.room.coverPhoto || card.latestPhoto;
  const src = usePhotoSource(ref);
  if (!ref) return <CoverFallback cover={card.room.cover} />;
  if (!src) return <Skeleton width="100%" height="100%" radius={0} />;
  return (
    <Image
      source={{ uri: src.uri, cacheKey: src.cacheKey }}
      recyclingKey={card.room.id}
      cachePolicy="memory-disk"
      transition={160}
      contentFit="cover"
      style={StyleSheet.absoluteFill}
      accessibilityIgnoresInvertColors
    />
  );
}

const HEART: Record<MemberDayStatus, string> = {
  done: "♥",
  in_progress: "♥",
  active: "♥",
  resting: "♥",
  not_started: "♡",
};

/** 今天的成員小愛心（完成＝黃、進行中＝藍、休息＝淡、還沒＝空心）；最多 5 顆 */
function Hearts({ statuses }: { statuses: MemberDayStatus[] }) {
  const { c } = useTheme();
  if (!statuses.length) return null;
  const color = (s: MemberDayStatus) =>
    s === "done" ? palette.sun400 : s === "in_progress" || s === "active" ? palette.sea400 : s === "resting" ? palette.sand300 : c.textFaint;
  const extra = statuses.length - 5;
  return (
    <View style={styles.hearts}>
      {statuses.slice(0, 5).map((s, i) => (
        <Text key={i} style={{ color: color(s), fontSize: 13, lineHeight: 15 }}>
          {HEART[s]}
        </Text>
      ))}
      {extra > 0 && <Text variant="micro" color="textMuted">+{extra}</Text>}
    </View>
  );
}

/**
 * 旅程牆上的一張拍立得：微歪（依 id 固定）、頂部一段紙膠帶、照片＋相紙下緣房名／🔥／愛心。
 * 按下時轉正並放大一點（UI 執行緒彈簧）。
 */
export const RoomPolaroid = memo(function RoomPolaroid({ card, onPress }: { card: RoomCard; onPress?: (id: string) => void }) {
  const { tr } = useT();
  const { c } = useTheme();
  const tilt = seeded(card.room.id) * 2.5;
  const tape = tapes[Math.abs(Math.round(seeded(card.room.id, 7) * 10)) % tapes.length];
  const ended = card.room.status !== "active";
  const label = `${card.room.name}${card.streak ? tr("rooms.dayStreak", { streak: card.streak }) : ""}${card.runners.length ? tr("rooms.onTheMove", { count: card.runners.length }) : ""}`;

  return (
    <PressableScale
      onPress={() => onPress?.(card.room.id)}
      testID={`rooms-room-${card.room.id}`}
      scaleTo={1.02}
      tilt={tilt}
      haptic="light"
      accessibilityLabel={label}
      style={styles.wrap}
    >
      <View style={[styles.paper, { backgroundColor: c.paper }, shadow("float", c.shadow)]}>
        <View style={[styles.photo, { backgroundColor: c.surfaceMuted }]}>
          <TileImage card={card} />
          {card.fresh && (
            <View style={[styles.newSticker, { backgroundColor: palette.sun400 }]}>
              <Text variant="micro" style={{ color: palette.ink900 }}>
                {tr("rooms.new")}
              </Text>
            </View>
          )}
          {card.runners.length > 0 && (
            <View style={styles.runners}>
              {card.runners.slice(0, 3).map((p, i) => (
                <Avatar key={p.id} profile={p} size={24} ring={palette.coral400} style={i > 0 ? { marginLeft: -8 } : undefined} />
              ))}
            </View>
          )}
          {ended && (
            <View style={[styles.endedBadge, { backgroundColor: c.surface }]}>
              <Text variant="micro" color="success">
                {tr("rooms.arrived")}
              </Text>
            </View>
          )}
        </View>
        <View style={styles.caption}>
          <Text variant="bodyStrong" numberOfLines={1} style={{ fontSize: 15 }}>
            {card.room.name}
          </Text>
          <View style={styles.metaRow}>
            {card.streak > 0 ? (
              <Text variant="caption" style={{ color: palette.sun700, fontWeight: "800" }}>
                🔥 {card.streak}
              </Text>
            ) : (
              <Text variant="caption" color="textMuted">
                {tr("rooms.memberCount", { memberCount: card.memberCount })}</Text>
            )}
            <Hearts statuses={card.team} />
          </View>
        </View>
      </View>
      <View pointerEvents="none" style={[styles.tape, { backgroundColor: tape, transform: [{ rotate: `${-tilt * 1.6 - 3}deg` }] }]} />
    </PressableScale>
  );
});

/** 載入中的拍立得骨架（也是歪的，形狀和真的一樣） */
export function RoomPolaroidSkeleton({ seed }: { seed: string }) {
  const { c } = useTheme();
  const tilt = seeded(seed) * 2.5;
  return (
    <View style={[styles.wrap, { transform: [{ rotate: `${tilt}deg` }] }]}>
      <View style={[styles.paper, { backgroundColor: c.paper }, shadow("card", c.shadow)]}>
        <Skeleton width="100%" height={undefined} radius={radii.sm} style={{ aspectRatio: 1 }} />
        <View style={styles.caption}>
          <Skeleton width="70%" height={14} />
          <Skeleton width="40%" height={12} style={{ marginTop: 8 }} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 8, paddingTop: 10, paddingBottom: 22 },
  paper: { borderRadius: 6, padding: 8, paddingBottom: 4 },
  photo: { aspectRatio: 1, borderRadius: 3, overflow: "hidden" },
  caption: { paddingHorizontal: 2, paddingTop: 10, paddingBottom: 8, gap: 4 },
  metaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  hearts: { flexDirection: "row", alignItems: "center", gap: 1 },
  center: { alignItems: "center", justifyContent: "center" },
  newSticker: {
    position: "absolute",
    top: 8,
    left: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "-10deg" }],
  },
  runners: { position: "absolute", top: 8, right: 8, flexDirection: "row" },
  endedBadge: { position: "absolute", bottom: 8, left: 8, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radii.pill },
  tape: { position: "absolute", top: 2, alignSelf: "center", width: 64, height: 20, borderRadius: 2 },
});
