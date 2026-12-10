import { memo, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Check, Plus, Ticket } from "lucide-react-native";
import { todayKey } from "@paipai/core/dates";
import { getProfile, getRoomMembers, getRoomSessions, snapFeed } from "@paipai/core/selectors";
import type { PrototypeState, Room } from "@paipai/core/types";
import { router, type Href } from "expo-router";
import { palette, radii, useTheme } from "@/theme";
import { PressableScale } from "@/ui/PressableScale";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { PhotoImage } from "./PhotoImage";
import { tr, useT } from "@/i18n";

interface Row {
  room: Room;
  cover: string | null;
  line: string;
  live: boolean;
}

function rowsFor(s: PrototypeState, rooms: Room[]): Row[] {
  const today = todayKey();
  return rooms.map((room) => {
    const feed = snapFeed(s, room.id);
    const cover = feed[0]?.photo ?? room.coverPhoto ?? null;
    const others = getRoomSessions(s, room.id).filter((x) => x.userId !== s.currentUserId);
    const live = getRoomSessions(s, room.id).length > 0;
    let line: string;
    if (others.length) {
      const who = getProfile(s, others[0].userId)?.displayName ?? tr("common.buddy");
      line = others.length > 1 ? tr("camera.andOthersAreTiming", { who, v: others.length - 1 }) : tr("camera.isTiming", { who });
    } else {
      const fresh = feed.filter((p) => p.date === today && p.userId !== s.currentUserId).length;
      line = fresh ? tr("camera.newPhotosToday", { fresh }) : tr("camera.people", { count: getRoomMembers(s, room.id).length });
    }
    return { room, cover, line, live };
  });
}

/**
 * 「要拍給哪個旅程？」（docs/RN-UX.md §5.3）：封面 44、房名、副行（誰計時中／今天幾張新照片／幾人）、選中勾；
 * 計時中的房間有 coral 小點。最下面「＋ 建立新旅程」「輸入邀請碼」（M2 前先開網頁版）。
 */
export const RoomPickerSheet = memo(function RoomPickerSheet({
  open,
  onClose,
  state,
  rooms,
  currentId,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  state: PrototypeState | null;
  rooms: Room[];
  currentId: string | null;
  onPick: (roomId: string) => void;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const rows = useMemo(() => (state && open ? rowsFor(state, rooms) : []), [state, rooms, open]);
  return (
    <Sheet open={open} onClose={onClose}>
      <Text variant="headline" style={{ marginBottom: 10 }}>
        {tr("camera.whichJourneyIsThisFor")}
      </Text>
      <View>
        {rows.map(({ room, cover, line, live }) => {
          const on = room.id === currentId;
          return (
            <PressableScale
              key={room.id}
              onPress={() => onPick(room.id)}
              haptic={false}
              scaleTo={0.98}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={tr("camera.nameLine", { name: room.name, line })}
              style={styles.row}
            >
              <View style={styles.coverWrap}>
                {cover ? (
                  <PhotoImage photoRef={cover} id={`pick-${room.id}`} style={styles.cover} />
                ) : (
                  <LinearGradient colors={[palette.sea100, palette.sea300]} style={styles.cover} />
                )}
                {live && <View style={[styles.liveDot, { borderColor: c.surface }]} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {room.name}
                </Text>
                <Text variant="caption" color="textMuted" numberOfLines={1}>
                  {line}
                </Text>
              </View>
              {on && <Check size={22} color={c.primary} strokeWidth={2.6} />}
            </PressableScale>
          );
        })}
        <View style={[styles.sep, { backgroundColor: c.line }]} />
        <ActionRow
          icon={<Plus size={20} color={palette.sea600} strokeWidth={2.6} />}
          tone={palette.sea50}
          title={tr("camera.startANewJourney")}
          onPress={() => {
            onClose();
            router.push("/room/new" as Href);
          }}
        />
        <ActionRow
          icon={<Ticket size={20} color={palette.sun700} strokeWidth={2.4} />}
          tone={palette.sun100}
          title={tr("common.enterInviteCode")}
          onPress={() => {
            onClose();
            router.push("/join" as Href);
          }}
        />
      </View>
    </Sheet>
  );
});

function ActionRow({ icon, tone, title, onPress }: { icon: React.ReactNode; tone: string; title: string; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} haptic="light" scaleTo={0.98} accessibilityLabel={title} style={styles.row}>
      <View style={[styles.cover, { backgroundColor: tone, alignItems: "center", justifyContent: "center" }]}>{icon}</View>
      <Text variant="bodyStrong" style={{ flex: 1 }}>
        {title}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 9, minHeight: 56 },
  coverWrap: { width: 44, height: 44 },
  cover: { width: 44, height: 44, borderRadius: 12, overflow: "hidden" },
  liveDot: { position: "absolute", right: -3, top: -3, width: 14, height: 14, borderRadius: 7, backgroundColor: palette.coral400, borderWidth: 2 },
  sep: { height: StyleSheet.hairlineWidth * 2, marginVertical: 6, borderRadius: radii.pill },
});
