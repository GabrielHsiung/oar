import { memo, useState } from "react";
import { ScrollView, StyleSheet, Text as RNText, View } from "react-native";
import type { Profile } from "@paipai/core/types";
import { useTheme } from "@/theme";
import { Avatar } from "@/ui/Avatar";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import type { ReactionSummary } from "./ReactionBar";
import { useT } from "@/i18n";

/** 誰回應了（點「❤️🔥 小明、小華 和其他 3 人」打開） */
export const ReactorsSheet = memo(function ReactorsSheet({
  reactions,
  profiles,
  myId,
  onClose,
}: {
  reactions: ReactionSummary[] | null;
  profiles: Map<string, Profile>;
  myId: string;
  onClose: () => void;
}) {
  const { tr } = useT();
  const { c } = useTheme();
  const [last, setLast] = useState<ReactionSummary[] | null>(reactions);
  if (reactions && reactions !== last) setLast(reactions);
  const list = reactions ?? last ?? [];
  const rows = list.flatMap((r) => r.userIds.map((u) => ({ emoji: r.emoji, userId: u })));
  return (
    <Sheet open={!!reactions} onClose={onClose}>
      <Text variant="headline" style={{ marginTop: 4, marginBottom: 10 }}>
        {tr("social.everyonesReactions")}
      </Text>
      <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
        {rows.map((r) => {
          const p = profiles.get(r.userId);
          return (
            <View key={`${r.emoji}:${r.userId}`} style={[styles.row, { borderBottomColor: c.line }]}>
              <Avatar profile={p} size={36} />
              <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>
                {r.userId === myId ? tr("common.me") : (p?.displayName ?? tr("common.members"))}
              </Text>
              <RNText style={styles.emoji}>{r.emoji}</RNText>
            </View>
          );
        })}
      </ScrollView>
    </Sheet>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  emoji: { fontSize: 22 },
});
