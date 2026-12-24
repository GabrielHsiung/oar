/**
 * 旅程成果頁裡的「最後感想」區塊（M4）：
 * - 旅程結束了：我還沒寫 → 大卡片「寫下最後感想」；寫了 → 「看我的旅程回顧」＋「修改我的感想」
 * - 進行中：一列「預覽我的旅程回顧」
 * - 大家的最後感想：橫滑卡片（心情、照片、文字）
 */
import { memo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { Sparkles } from "lucide-react-native";
import { journeyIsOver } from "@paipai/core/recap";
import { getProfile } from "@paipai/core/selectors";
import type { Room } from "@paipai/core/types";
import { selectState, useData } from "@/data/store";
import { PhotoImage } from "@/features/social/PhotoImage";
import { palette, radii, shadow, space, useTheme } from "@/theme";
import { Avatar } from "@/ui/Avatar";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";
import { openJourneyReview } from "./index";
import { useReflections, type Reflection } from "./reflections";

export function SummaryReflections({ room }: { room: Room }) {
  const { tr } = useT();
  const { c } = useTheme();
  const state = useData(selectState);
  const { list } = useReflections(room.id);
  const me = state?.currentUserId;
  const mine = list?.find((r) => r.userId === me) ?? null;
  const over = journeyIsOver(room);

  return (
    <Animated.View entering={FadeInDown.delay(120).duration(360)} style={{ marginHorizontal: space.md }}>
      {over && !mine ? (
        <View style={[styles.cta, { backgroundColor: palette.sea500 }, shadow("float", c.shadow)]} testID="summary-review-cta">
          <View style={{ flex: 1 }}>
            <Text variant="headline" style={{ color: palette.white }}>
              {tr("review.summaryCtaTitle")}
            </Text>
            <Text variant="caption" style={{ color: "rgba(255,255,255,0.9)", marginTop: 4 }}>
              {tr("review.summaryCtaSub")}
            </Text>
            <View style={{ marginTop: 12, alignSelf: "flex-start" }}>
              <Button title={tr("review.writeMine")} variant="sun" size="md" onPress={() => openJourneyReview(room.id)} testID="summary-write-reflection" />
            </View>
          </View>
          <Mascot mood="wave" size={78} />
        </View>
      ) : (
        <View style={{ gap: 8, marginTop: space.md }}>
          <Button
            title={tr("review.summarySeeReview")}
            variant={over ? "primary" : "secondary"}
            icon={<Sparkles size={18} color={over ? "#fff" : c.text} />}
            onPress={() => openJourneyReview(room.id)}
            testID="summary-see-review"
          />
          {mine ? <Button title={tr("review.summaryEdit")} variant="ghost" onPress={() => openJourneyReview(room.id, { write: true })} /> : null}
        </View>
      )}

      {list && list.length > 0 ? (
        <View style={{ marginTop: space.lg }}>
          <Text variant="section" style={{ marginBottom: 10, marginHorizontal: 2 }}>
            {tr("review.reflectionsTitle")}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: space.md, paddingBottom: 6 }} style={{ marginHorizontal: -space.md }}>
            {list.map((r) => (
              <ReflectionCard key={r.id} r={r} />
            ))}
          </ScrollView>
        </View>
      ) : null}
    </Animated.View>
  );
}

const ReflectionCard = memo(function ReflectionCard({ r }: { r: Reflection }) {
  const { c } = useTheme();
  const { tr } = useT();
  const state = useData(selectState);
  const p = state ? getProfile(state, r.userId) : undefined;
  return (
    <View style={[styles.card, { backgroundColor: c.surface }, shadow("card", c.shadow)]}>
      {r.photo ? (
        <View style={styles.photo}>
          <PhotoImage photoRef={r.photo} style={StyleSheet.absoluteFill} />
        </View>
      ) : null}
      <View style={styles.who}>
        <Avatar profile={p} size={28} />
        <Text variant="caption" style={{ fontWeight: "800", flex: 1 }} numberOfLines={1}>
          {p?.displayName ?? tr("common.buddy")}
        </Text>
        {r.mood ? <Text style={{ fontSize: 18, lineHeight: 22 }}>{r.mood}</Text> : null}
      </View>
      <Text variant="callout" numberOfLines={r.photo ? 3 : 7} style={{ marginTop: 8 }}>
        {r.content}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  cta: { marginTop: space.md, borderRadius: radii.xl, padding: 18, flexDirection: "row", alignItems: "center", gap: 10 },
  card: { width: 240, borderRadius: radii.card, padding: 14 },
  photo: { height: 120, borderRadius: radii.md, overflow: "hidden", marginBottom: 10 },
  who: { flexDirection: "row", alignItems: "center", gap: 8 },
});
