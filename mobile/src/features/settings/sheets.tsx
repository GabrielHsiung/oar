/**
 * 設定用的底部面板（不用 Alert）：確認、登出、評分、每日提醒時間。
 */
import { useEffect, useState, type ReactNode } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { SheetTextInput as BottomSheetTextInput } from "@/ui/Sheet";
import Animated, { FadeIn, ZoomIn, useReducedMotion } from "react-native-reanimated";
import { Minus, Plus, Star } from "lucide-react-native";
import { useActions } from "@/data/store";
import { useAuth } from "@/lib/auth";
import { haptics } from "@/lib/haptics";
import { palette, radii, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { Button } from "@/ui/Button";
import { Mascot, type MascotMood } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { clockLabel, DEFAULT_REMINDER, fromHHMM, toHHMM } from "./prefs";
import { localized, tr, useT } from "@/i18n";

/* ───────── 通用確認 ───────── */

export function ConfirmSheet({
  open,
  onClose,
  title,
  body,
  mood = "wow",
  art,
  confirmLabel,
  cancelLabel = tr("common.neverMind"),
  danger,
  busy,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  body?: ReactNode;
  mood?: MascotMood;
  art?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Sheet open={open} onClose={busy ? () => undefined : onClose}>
      <View style={styles.center}>
        {art ?? <Mascot mood={mood} size={84} />}
        <Text variant="headline" align="center" style={{ marginTop: 8 }}>
          {title}
        </Text>
        {typeof body === "string" ? (
          <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 6, maxWidth: 320 }}>
            {body}
          </Text>
        ) : (
          body
        )}
      </View>
      <View style={styles.actions}>
        <Button title={confirmLabel} variant={danger ? "danger" : "primary"} busy={busy} onPress={onConfirm} />
        <Button title={cancelLabel} variant="ghost" disabled={busy} onPress={onClose} />
      </View>
    </Sheet>
  );
}

/* ───────── 登出 ───────── */

export function SignOutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { tr } = useT();
  const { signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <ConfirmSheet
      open={open}
      onClose={onClose}
      mood="wave"
      title={tr("settings.signOut")}
      body={tr("settings.nextTimeYouSignIn")}
      confirmLabel={tr("settings.signOut2")}
      danger
      busy={busy}
      onConfirm={async () => {
        setBusy(true);
        haptics.medium();
        await signOut();
        setBusy(false);
        onClose();
      }}
    />
  );
}

/* ───────── 給拍拍評分 ───────── */

const STAR_WORDS = localized(() => ["", tr("settings.needsWork"), tr("settings.itsOkay"), tr("settings.prettyGood"), tr("settings.loveIt"), tr("settings.absolutelyLoveIt")]);

export function RatingSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { tr } = useT();
  const { c } = useTheme();
  const actions = useActions();
  const toast = useToast();
  const reduce = useReducedMotion();
  const [stars, setStars] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  // 關掉後（動畫結束）清空
  useEffect(() => {
    if (open) return;
    const t = setTimeout(() => {
      setStars(0);
      setMessage("");
      setDone(false);
    }, 320);
    return () => clearTimeout(t);
  }, [open]);

  const send = async () => {
    if (!stars || busy) return;
    setBusy(true);
    const r = await actions.submitFeedback({ kind: "rating", stars, message });
    setBusy(false);
    if (!r.ok) {
      haptics.warning();
      return toast(r.error);
    }
    haptics.success();
    setDone(true);
  };

  return (
    <Sheet open={open} onClose={onClose}>
      {done ? (
        <Thanks
          title={stars >= 4 ? tr("settings.soGladYouLikePaipai") : tr("settings.thanksForBeingHonestWith")}
          body={stars >= 4 ? tr("settings.oncePaipaiIsOnThe") : tr("settings.weReadEverySingleOne")}
          onClose={onClose}
        />
      ) : (
        <View style={styles.center}>
          <Mascot mood={stars >= 4 ? "clap" : stars ? "happy" : "wow"} size={84} />
          <Text variant="headline" align="center" style={{ marginTop: 8 }}>
            {tr("settings.ratePaipai")}
          </Text>
          <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 4 }}>
            {tr("settings.howsItFeelingSoFar")}
          </Text>
          <View style={styles.stars} accessibilityRole="radiogroup" accessibilityLabel={tr("settings.stars")}>
            {[1, 2, 3, 4, 5].map((n) => {
              const on = n <= stars;
              return (
                <PressableScale
                  key={n}
                  scaleTo={0.82}
                  haptic="select"
                  onPress={() => setStars(n)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: stars === n }}
                  accessibilityLabel={tr("settings.stars2", { n })}
                  style={styles.star}
                >
                  {on && !reduce ? (
                    <Animated.View key={`on${n}-${stars}`} entering={ZoomIn.springify().damping(11).stiffness(240).delay((n - 1) * 30)}>
                      <Star size={38} color={palette.sun400} fill={palette.sun400} strokeWidth={1.6} />
                    </Animated.View>
                  ) : (
                    <Star size={38} color={on ? palette.sun400 : c.textFaint} fill={on ? palette.sun400 : "transparent"} strokeWidth={1.6} />
                  )}
                </PressableScale>
              );
            })}
          </View>
          <Text variant="callout" style={{ color: palette.sun700, height: 22, fontWeight: "700" }}>
            {STAR_WORDS[stars]}
          </Text>
          {stars > 0 && (
            <Animated.View entering={FadeIn.duration(dur.base)} style={{ alignSelf: "stretch", marginTop: 10 }}>
              <BottomSheetTextInput
                value={message}
                onChangeText={(t) => setMessage(t.slice(0, 2000))}
                multiline
                placeholder={stars >= 4 ? tr("settings.whatDoYouLikeMost") : tr("settings.whatCouldBeBetterOptional")}
                placeholderTextColor={c.textFaint}
                selectionColor={c.primary}
                style={[styles.textarea, { backgroundColor: c.surfaceMuted, color: c.text }]}
              />
            </Animated.View>
          )}
          <Button title={tr("common.send")} disabled={!stars} busy={busy} onPress={() => void send()} style={{ alignSelf: "stretch", marginTop: 18 }} />
        </View>
      )}
    </Sheet>
  );
}

export function Thanks({ title, body, onClose }: { title: string; body: string; onClose: () => void }) {
  const { tr } = useT();
  return (
    <View style={styles.center}>
      <Mascot mood="clap" size={96} />
      <Text variant="headline" align="center" style={{ marginTop: 10 }}>
        {title}
      </Text>
      <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 6, maxWidth: 300 }}>
        {body}
      </Text>
      <Button title={tr("common.ok")} onPress={onClose} style={{ alignSelf: "stretch", marginTop: 20 }} />
    </View>
  );
}

/* ───────── 每日提醒時間 ───────── */

const PRESETS = ["07:00", "08:00", "12:00", "18:00", "20:00", "21:00", "22:00"];

/**
 * 選一個房間的每日提醒時間：常用時間膠囊＋小時／分鐘微調（分鐘 5 分一格）。
 * 「關閉提醒」＝setReminder(roomId, null)。
 */
export function ReminderSheet({ roomId, roomName, current, onClose }: { roomId: string | null; roomName: string; current: string | null; onClose: () => void }) {
  const { tr } = useT();
  const { c } = useTheme();
  const actions = useActions();
  const toast = useToast();
  const [t, setT] = useState(current ?? DEFAULT_REMINDER);
  useEffect(() => {
    if (roomId) setT(current ?? DEFAULT_REMINDER);
  }, [roomId, current]);
  const mins = fromHHMM(t);
  const step = (d: number) => {
    haptics.select();
    setT(toHHMM(mins + d));
  };
  const save = (time: string | null) => {
    if (!roomId) return;
    const r = actions.setReminder(roomId, time);
    if (!r.ok) {
      haptics.warning();
      return toast(r.error);
    }
    haptics.success();
    toast(time ? tr("settings.wellRemindYouEveryDay", { clockLabel: clockLabel(time) }) : tr("settings.dailyReminderOff"));
    onClose();
  };
  const [hh, mm] = t.split(":");
  return (
    <Sheet open={!!roomId} onClose={onClose}>
      <Text variant="headline" align="center">
        {tr("common.dailyReminder")}
      </Text>
      <Text variant="callout" color="textMuted" align="center" numberOfLines={1} style={{ marginTop: 2 }}>
        {roomName}
      </Text>

      <View style={styles.clock}>
        <Stepper label={tr("common.hr")} onMinus={() => step(-60)} onPlus={() => step(60)} />
        <View style={{ alignItems: "center", minWidth: 150 }}>
          <Text tabular style={[styles.bigTime, { color: c.text }]} accessibilityLabel={clockLabel(t)}>
            {hh}
            <Text style={[styles.bigTime, { color: c.textFaint }]}>:</Text>
            {mm}
          </Text>
          <Text variant="caption" color="textMuted">
            {clockLabel(t)}
          </Text>
        </View>
        <Stepper label={tr("settings.minutes")} onMinus={() => step(-5)} onPlus={() => step(5)} />
      </View>

      <View style={styles.presets}>
        {PRESETS.map((p) => {
          const on = p === t;
          return (
            <PressableScale
              key={p}
              haptic="select"
              onPress={() => setT(p)}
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

      <Text variant="caption" color="textMuted" align="center" style={{ marginTop: 14 }}>
        {tr("settings.youllOnlyBeRemindedIf")}
      </Text>
      <View style={styles.actions}>
        <Button title={current ? tr("common.save") : tr("settings.turnOnReminder")} onPress={() => save(t)} disabled={current === t} />
        {current ? <Button title={tr("settings.turnOffReminder")} variant="ghost" onPress={() => save(null)} /> : <Button title={tr("common.notNow")} variant="ghost" onPress={onClose} />}
      </View>
    </Sheet>
  );
}

function Stepper({ label, onMinus, onPlus }: { label: string; onMinus: () => void; onPlus: () => void }) {
  const { tr } = useT();
  const { c } = useTheme();
  return (
    <View style={{ alignItems: "center", gap: 8 }}>
      <PressableScale haptic={false} onPress={onPlus} accessibilityLabel={tr("settings.up", { label })} style={[styles.stepBtn, { backgroundColor: c.surfaceMuted }]}>
        <Plus size={20} color={c.text} strokeWidth={2.6} />
      </PressableScale>
      <PressableScale haptic={false} onPress={onMinus} accessibilityLabel={tr("settings.down", { label })} style={[styles.stepBtn, { backgroundColor: c.surfaceMuted }]}>
        <Minus size={20} color={c.text} strokeWidth={2.6} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center" },
  actions: { gap: 8, marginTop: 20 },
  stars: { flexDirection: "row", gap: 4, marginTop: 14 },
  star: { width: 52, height: 52, alignItems: "center", justifyContent: "center" },
  textarea: {
    minHeight: 92,
    borderRadius: radii.lg,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 16,
    lineHeight: 22,
    textAlignVertical: "top",
    ...Platform.select({ android: { includeFontPadding: false } }),
  },
  clock: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 18, marginTop: 18 },
  bigTime: { fontSize: 52, lineHeight: 60, fontWeight: "800", fontVariant: ["tabular-nums"] },
  stepBtn: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  presets: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 18 },
  preset: { height: 36, paddingHorizontal: 14, borderRadius: radii.pill, alignItems: "center", justifyContent: "center" },
});
