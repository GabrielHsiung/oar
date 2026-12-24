/**
 * 設定 › 通知與敲一下（M4）：推播的分類開關、勿擾時段、每天最多幾則。
 * 值存在伺服器 push_prefs（./prefs.ts）；判斷都在資料庫，這裡只負責讓人看得懂、改得到。
 */
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { BellOff, CalendarCheck, Flame, Heart, MoonStar, Sparkles, Users, type LucideIcon } from "lucide-react-native";
import { ChoiceRow, Group, ICON, Row, SwitchRow } from "@/features/settings/ui";
import { clockLabel, fromHHMM, toHHMM } from "@/features/settings/prefs";
import { haptics } from "@/lib/haptics";
import { radii, useTheme } from "@/theme";
import { Button } from "@/ui/Button";
import { PressableScale } from "@/ui/PressableScale";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { useT, type MessageKey } from "@/i18n";
import { DAILY_CAPS, PUSH_CATEGORIES, savePushPrefs, usePushPrefs, type PushCategory } from "./prefs";

const META: Record<PushCategory, { icon: LucideIcon; color: string; title: MessageKey; sub: MessageKey }> = {
  interact: { icon: Heart, color: ICON.coral, title: "notify.catInteract", sub: "notify.catInteractSub" },
  friends: { icon: Users, color: ICON.sea, title: "notify.catFriends", sub: "notify.catFriendsSub" },
  streak: { icon: Flame, color: ICON.sun, title: "notify.catStreak", sub: "notify.catStreakSub" },
  recap: { icon: Sparkles, color: ICON.sky, title: "notify.catRecap", sub: "notify.catRecapSub" },
  journey: { icon: CalendarCheck, color: ICON.leaf, title: "notify.catJourney", sub: "notify.catJourneySub" },
};

export function NotifySettingsGroups() {
  const { tr } = useT();
  const toast = useToast();
  const { prefs } = usePushPrefs();
  const [quietOpen, setQuietOpen] = useState(false);

  const save = async (patch: Parameters<typeof savePushPrefs>[0], msg?: string) => {
    const err = await savePushPrefs(patch);
    if (err) {
      haptics.warning();
      toast(tr("notify.couldntSave"));
      return;
    }
    if (msg) toast(msg);
  };

  const quietValue = prefs.quietEnabled ? `${clockLabel(prefs.quietStart)} – ${clockLabel(prefs.quietEnd)}` : tr("common.off");

  return (
    <>
      <Group title={tr("notify.whatToPush")} footer={tr("notify.whatToPushFooter")}>
        {PUSH_CATEGORIES.map((cat) => {
          const m = META[cat];
          const on = prefs.categories[cat];
          return (
            <SwitchRow
              key={cat}
              icon={on ? m.icon : BellOff}
              iconColor={on ? m.color : ICON.gray}
              title={tr(m.title)}
              subtitle={tr(m.sub)}
              on={on}
              onChange={(v) => void save({ categories: { ...prefs.categories, [cat]: v } }, v ? tr("notify.catOn", { name: tr(m.title) }) : tr("notify.catOff", { name: tr(m.title) }))}
            />
          );
        })}
      </Group>

      <Group footer={tr("notify.quietFooter")}>
        <Row icon={MoonStar} iconColor={prefs.quietEnabled ? ICON.sea : ICON.gray} title={tr("notify.quietHours")} value={quietValue} onPress={() => setQuietOpen(true)} testID="notify-quiet" />
      </Group>

      <Group title={tr("notify.dailyCap")} inset={18} footer={tr("notify.dailyCapFooter")}>
        {DAILY_CAPS.map((n) => (
          <ChoiceRow
            key={n}
            title={tr("notify.capN", { count: n })}
            subtitle={n === 3 ? tr("notify.capRecommended") : undefined}
            selected={prefs.dailyCap === n}
            onSelect={() => void save({ dailyCap: n }, tr("notify.capSet", { count: n }))}
          />
        ))}
      </Group>

      <QuietHoursSheet
        open={quietOpen}
        onClose={() => setQuietOpen(false)}
        enabled={prefs.quietEnabled}
        start={prefs.quietStart}
        end={prefs.quietEnd}
        onSave={(p) => {
          setQuietOpen(false);
          void save(p, p.quietEnabled ? tr("notify.quietSet", { start: clockLabel(p.quietStart), end: clockLabel(p.quietEnd) }) : tr("notify.quietOffToast"));
        }}
      />
    </>
  );
}

const STARTS = ["21:00", "22:00", "23:00", "00:00"];
const ENDS = ["07:00", "08:00", "09:00", "10:00"];

function QuietHoursSheet({
  open,
  onClose,
  enabled,
  start,
  end,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  enabled: boolean;
  start: string;
  end: string;
  onSave: (p: { quietEnabled: boolean; quietStart: string; quietEnd: string }) => void;
}) {
  const { tr } = useT();
  const [s, setS] = useState(start);
  const [e, setE] = useState(end);
  useEffect(() => {
    if (open) {
      setS(start);
      setE(end);
    }
  }, [open, start, end]);
  return (
    <Sheet open={open} onClose={onClose} testID="quiet-sheet">
      <Text variant="headline" align="center">
        {tr("notify.quietHours")}
      </Text>
      <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 4 }}>
        {tr("notify.quietSheetSub")}
      </Text>
      <TimeChooser label={tr("notify.quietFrom")} value={s} options={STARTS} onChange={setS} />
      <TimeChooser label={tr("notify.quietTo")} value={e} options={ENDS} onChange={setE} />
      <View style={{ gap: 8, marginTop: 22 }}>
        <Button title={enabled ? tr("common.save") : tr("notify.turnOnQuiet")} disabled={s === e} onPress={() => onSave({ quietEnabled: true, quietStart: s, quietEnd: e })} />
        {enabled ? (
          <Button title={tr("notify.turnOffQuiet")} variant="ghost" onPress={() => onSave({ quietEnabled: false, quietStart: s, quietEnd: e })} />
        ) : (
          <Button title={tr("common.notNow")} variant="ghost" onPress={onClose} />
        )}
      </View>
    </Sheet>
  );
}

function TimeChooser({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  const { c } = useTheme();
  const { tr } = useT();
  const step = (d: number) => {
    haptics.select();
    onChange(toHHMM(fromHHMM(value) + d));
  };
  return (
    <View style={styles.chooser}>
      <View style={styles.chooserHead}>
        <Text variant="caption" color="textMuted">
          {label}
        </Text>
        <View style={styles.stepRow}>
          <PressableScale haptic={false} onPress={() => step(-30)} accessibilityLabel={tr("notify.earlier", { label })} style={[styles.stepBtn, { backgroundColor: c.surfaceMuted }]}>
            <Text style={{ fontSize: 20, fontWeight: "800", color: c.text }}>−</Text>
          </PressableScale>
          <Text tabular style={[styles.time, { color: c.text }]} accessibilityLabel={clockLabel(value)}>
            {value}
          </Text>
          <PressableScale haptic={false} onPress={() => step(30)} accessibilityLabel={tr("notify.later", { label })} style={[styles.stepBtn, { backgroundColor: c.surfaceMuted }]}>
            <Text style={{ fontSize: 20, fontWeight: "800", color: c.text }}>+</Text>
          </PressableScale>
        </View>
      </View>
      <View style={styles.presets}>
        {options.map((p) => {
          const on = p === value;
          return (
            <PressableScale
              key={p}
              haptic="select"
              onPress={() => onChange(p)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={clockLabel(p)}
              style={[styles.preset, { backgroundColor: on ? c.primary : c.surfaceMuted }]}
            >
              <Text variant="caption" tabular style={{ color: on ? c.onPrimary : c.text, fontWeight: "700" }}>
                {p}
              </Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chooser: { marginTop: 18 },
  chooserHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  stepBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  time: { fontSize: 30, lineHeight: 36, fontWeight: "800", minWidth: 92, textAlign: "center" },
  presets: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  preset: { height: 34, paddingHorizontal: 14, borderRadius: radii.pill, alignItems: "center", justifyContent: "center" },
});
