/**
 * 初衷全文 `/room/[roomId]/mission`（RN-UX §6.2「初衷」、§6.6：初衷四問不放在建房裡，房主隨時可以寫）。
 * 四個問句一張一張卡片；房主點「寫下來／改一改」開面板。改過會留下紀錄（core updateMission → mission_revisions）。
 */
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft, Pencil } from "lucide-react-native";
import { getRoom, isAdmin } from "@paipai/core/selectors";
import type { MissionField } from "@paipai/core/types";
import { selectState, useActions, useData } from "@/data/store";
import { haptics } from "@/lib/haptics";
import { radii, shadow, useTheme } from "@/theme";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { Field } from "./form";
import { MISSION_FIELDS, toLines } from "./labels";
import { useRoomColors } from "./theme";
import { useT } from "@/i18n";

export function MissionScreen({ roomId }: { roomId: string }) {
  const { tr } = useT();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const state = useData(selectState);
  const actions = useActions();
  const toast = useToast();
  const room = state ? getRoom(state, roomId) : undefined;
  const colors = useRoomColors(room);
  const [edit, setEdit] = useState<MissionField | null>(null);
  const [draft, setDraft] = useState("");
  const admin = !!state && !!room && isAdmin(state, room.id) && room.status === "active";
  const empty = !!room && MISSION_FIELDS.every((f) => !room[f.field].trim());

  const save = () => {
    if (!room || !edit) return;
    const r = actions.updateMission(room.id, { [edit]: draft.trim() });
    if (!r.ok) {
      haptics.warning();
      toast(r.error);
      return;
    }
    haptics.success();
    toast(tr("room.savedEveryoneCanSeeIt"));
    setEdit(null);
  };

  const field = MISSION_FIELDS.find((f) => f.field === edit);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
      <View style={styles.header}>
        <PressableScale haptic="light" onPress={() => (router.canGoBack() ? router.back() : router.replace("/rooms"))} testID="page-back" accessibilityLabel={tr("common.back")} style={[styles.back, { backgroundColor: c.surface }, shadow("press", c.shadow)]}>
          <ChevronLeft size={24} color={c.text} strokeWidth={2.4} />
        </PressableScale>
        <Text variant="bodyStrong" style={{ flex: 1, textAlign: "center", marginRight: 40 }}>
          {tr("room.whyWeStarted")}
        </Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40, gap: 14 }}>
        {room && empty && (
          <View style={styles.empty}>
            <Mascot mood="wave" size={96} />
            <Text variant="headline" align="center" style={{ marginTop: 10 }}>
              {admin ? tr("room.writeDownWhyYouStarted") : tr("room.theOwnerHasntWrittenThis")}
            </Text>
            <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 4 }}>
              {tr("room.whenThingsGetTiringEveryone")}
            </Text>
          </View>
        )}
        {room &&
          MISSION_FIELDS.map((f) => {
            const text = room[f.field].trim();
            if (!text && !admin) return null;
            const lines = f.field === "expectedOutcome" ? toLines(text) : null;
            return (
              <View key={f.field} style={[styles.card, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
                <View style={styles.cardHead}>
                  <Text style={{ fontSize: 22 }}>{f.emoji}</Text>
                  <Text variant="caption" color="textMuted" style={{ flex: 1, fontWeight: "700" }}>
                    {f.label}
                  </Text>
                  {admin && (
                    <PressableScale
                      haptic="light"
                      hitSlop={8}
                      onPress={() => {
                        setDraft(room[f.field]);
                        setEdit(f.field);
                      }}
                      accessibilityLabel={`${text ? tr("room.edit") : tr("room.write")}${f.short}`}
                      style={[styles.editBtn, { backgroundColor: colors.softer }]}
                    >
                      <Pencil size={14} color={colors.primaryStrong} />
                      <Text variant="micro" style={{ color: colors.primaryStrong }}>
                        {text ? tr("room.editIt") : tr("room.writeItDown")}
                      </Text>
                    </PressableScale>
                  )}
                </View>
                {lines ? (
                  lines.map((l) => (
                    <Text key={l} variant="body" style={{ marginTop: 6 }}>
                      {tr("room.dotLine", { l })}
                    </Text>
                  ))
                ) : text ? (
                  <Text variant="body" style={{ marginTop: 8, fontSize: 17, lineHeight: 26 }}>
                    {text}
                  </Text>
                ) : (
                  <Text variant="callout" color="textFaint" style={{ marginTop: 8 }}>
                    {f.placeholder}
                  </Text>
                )}
              </View>
            );
          })}
      </ScrollView>

      <Sheet open={!!edit} onClose={() => setEdit(null)}>
        <Text variant="headline">{field?.label}</Text>
        <Text variant="caption" color="textMuted" style={{ marginTop: 2 }}>
          {tr("room.editsAreKeptInThe")}
        </Text>
        <View style={{ marginTop: 12 }}>
          <Field inSheet value={draft} onChangeText={setDraft} placeholder={field?.placeholder} maxLength={500} multiline autoFocus accessibilityLabel={field?.short} />
        </View>
        <Button title={tr("common.save")} onPress={save} style={{ marginTop: 16 }} />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, height: 52 },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center", paddingVertical: 20 },
  card: { borderRadius: radii.card, padding: 18 },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  editBtn: { flexDirection: "row", alignItems: "center", gap: 4, height: 28, paddingHorizontal: 10, borderRadius: radii.pill },
});
