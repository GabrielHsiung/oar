import { memo } from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { AlarmClock, CalendarClock, CheckCircle2, Hourglass, Trophy, type LucideIcon } from "lucide-react-native";
import type { MemberDayStatus } from "@paipai/core/types";
import { CoverIllustration } from "@/features/room/CoverArt";
import type { JourneyPhase } from "@/features/room/journeyPhase";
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

function TileImage({ card }: { card: RoomCard }) {
  const ref = card.room.coverPhoto || card.latestPhoto;
  const src = usePhotoSource(ref);
  if (!ref) return <CoverIllustration cover={card.room.cover} theme={card.room.theme} />;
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
          {ended && <View pointerEvents="none" style={styles.endedVeil} />}
          <PhaseBadge phase={card.phase} />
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

const BADGE: Partial<Record<JourneyPhase["kind"], { icon: LucideIcon; bg: string; fg: string }>> = {
  ended: { icon: CheckCircle2, bg: "rgba(255,255,255,0.94)", fg: palette.leaf600 },
  due: { icon: AlarmClock, bg: palette.coral400, fg: "#fff" },
  goal: { icon: Trophy, bg: palette.sun400, fg: palette.ink900 },
  last: { icon: Hourglass, bg: palette.coral400, fg: "#fff" },
  ending: { icon: Hourglass, bg: "rgba(255,255,255,0.94)", fg: palette.sun700 },
  upcoming: { icon: CalendarClock, bg: "rgba(255,255,255,0.94)", fg: palette.sea600 },
};

/** 照片左下角的小徽章：已結束 ✓／已到期／目標達成／最後一天／剩 N 天／N 天後出發（進行中且還很久就不顯示） */
export function PhaseBadge({ phase }: { phase: JourneyPhase }) {
  const { tr } = useT();
  const b = BADGE[phase.kind];
  if (!b) return null;
  const label =
    phase.kind === "ended"
      ? tr("rooms.badgeEnded")
      : phase.kind === "due"
        ? tr("rooms.badgeDue")
        : phase.kind === "goal"
          ? tr("rooms.badgeGoal")
          : phase.kind === "last"
            ? tr("rooms.badgeLast")
            : phase.kind === "ending"
              ? tr("rooms.badgeLeft", { left: phase.left })
              : phase.kind === "upcoming"
                ? tr("rooms.badgeUpcoming", { n: phase.in })
                : "";
  const Icon = b.icon;
  return (
    <View style={[styles.badge, { backgroundColor: b.bg }, shadow("press", "#0b2a4a")]} accessibilityLabel={label}>
      <Icon size={13} color={b.fg} strokeWidth={2.6} />
      <Text variant="micro" style={{ color: b.fg, fontWeight: "800" }} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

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
  endedVeil: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(255,255,255,0.28)" },
  badge: { position: "absolute", bottom: 8, left: 8, maxWidth: "88%", flexDirection: "row", alignItems: "center", gap: 4, paddingLeft: 7, paddingRight: 9, height: 24, borderRadius: radii.pill },
  tape: { position: "absolute", top: 2, alignSelf: "center", width: 64, height: 20, borderRadius: 2 },
});
