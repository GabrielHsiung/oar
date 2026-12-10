import { memo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { sessionElapsedSeconds } from "@paipai/core/selectors";
import type { Profile, Task, TaskSession } from "@paipai/core/types";
import { radii, useTheme } from "@/theme";
import { Avatar } from "@/ui/Avatar";
import { PressableScale } from "@/ui/PressableScale";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { PokeButton } from "./PokeButton";
import type { PokeTarget } from "./poke";
import { localized, tr, useT } from "@/i18n";

export const QUICK_POKES = localized(() => [tr("social.letsSetOffTogether"), tr("social.youGotThis"), tr("social.missYou")] as const);

export interface PokePerson extends PokeTarget {
  profile: Profile | undefined;
  session?: TaskSession | null;
  sessionTask?: Task;
  /** 今天拍了幾張 */
  todayCount?: number;
}

/**
 * 人卡 PokeSheet（RN-UX §5.8）：大頭像＋名字＋今天狀態＋快速訊息膠囊＋大按鈕「👋 敲一下」。
 * 從朋友列「今天還沒拍」的人（虛線環）直接打開；不是長按。
 */
export const PokeSheet = memo(function PokeSheet({ person, onClose }: { person: PokePerson | null; onClose: () => void }) {
  const { tr } = useT();
  const { c } = useTheme();
  const [body, setBody] = useState<string | null>(null);
  const [last, setLast] = useState<PokePerson | null>(person);
  if (person && person !== last) setLast(person);
  const p = person ?? last;
  const name = p?.profile?.displayName ?? tr("common.friend");

  const status = (() => {
    if (!p) return "";
    if (p.session) {
      const min = Math.floor(sessionElapsedSeconds(p.session) / 60);
      return tr("social.onTheMoveMin", { v: p.sessionTask?.title ?? tr("common.tasks"), min });
    }
    if (p.todayCount) return tr("social.photosToday", { todayCount: p.todayCount });
    return tr("social.noPhotosYet");
  })();

  return (
    <Sheet
      open={!!person}
      onClose={() => {
        setBody(null);
        onClose();
      }}
    >
      {p && (
        <View style={styles.wrap}>
          <Avatar profile={p.profile} size={84} />
          <Text variant="headline" style={{ marginTop: 12 }} numberOfLines={1}>
            {name}
          </Text>
          <Text variant="callout" color="textMuted" style={{ marginTop: 2 }}>
            {status}
          </Text>
          <View style={styles.chips}>
            {QUICK_POKES.map((q) => {
              const on = body === q;
              return (
                <PressableScale
                  key={q}
                  haptic="select"
                  onPress={() => setBody(on ? null : q)}
                  accessibilityState={{ selected: on }}
                  style={[styles.chip, { backgroundColor: on ? c.primarySoft : c.surfaceMuted, borderColor: on ? c.primary : "transparent" }]}
                >
                  <Text variant="callout" style={{ fontWeight: on ? "700" : "500", color: on ? c.primaryPressed : c.text }}>
                    {q}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
          <PokeButton target={p} name={name} body={body ?? undefined} onSent={onClose} style={{ alignSelf: "stretch", marginTop: 18 }} />
        </View>
      )}
    </Sheet>
  );
});

const styles = StyleSheet.create({
  wrap: { alignItems: "center", paddingTop: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 18 },
  chip: { paddingHorizontal: 14, height: 38, borderRadius: radii.pill, justifyContent: "center", borderWidth: 1.5 },
});
