import { memo } from "react";
import { ScrollView, StyleSheet } from "react-native";
import type { ID, Room } from "@paipai/core/types";
import { palette, radii, useTheme } from "@/theme";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";

/** 房間篩選膠囊（橫捲）：全部／各房間；切換有 selection 觸感 */
export const RoomChips = memo(function RoomChips({ rooms, value, onChange }: { rooms: Room[]; value: ID | null; onChange: (id: ID | null) => void }) {
  const { tr } = useT();
  const { c } = useTheme();
  if (rooms.length < 2) return null;
  const all: { id: ID | null; name: string }[] = [{ id: null, name: tr("feed.all") }, ...rooms.map((r) => ({ id: r.id, name: r.name }))];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} style={styles.scroll}>
      {all.map((r) => {
        const on = r.id === value;
        return (
          <PressableScale
            key={r.id ?? "all"}
            haptic="select"
            onPress={() => onChange(r.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[styles.chip, on ? { backgroundColor: palette.ink900 } : { backgroundColor: c.surface, borderColor: c.line, borderWidth: StyleSheet.hairlineWidth }]}
          >
            <Text variant="callout" numberOfLines={1} style={{ fontWeight: on ? "700" : "500", color: on ? palette.white : c.text, maxWidth: 140 }}>
              {r.name}
            </Text>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  row: { paddingHorizontal: 16, gap: 8, paddingVertical: 8 },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: radii.pill, justifyContent: "center" },
});
