/**
 * 旅程到期／目標達成／已結束：房間頂部的橫幅＋房主的詢問面板。
 * - 結束日過了還沒結束（due）：打開房間時問房主「延長幾天，還是結束旅程」（一天最多問一次，「之後再說」也算）；
 *   成員看到橫幅「等房主決定」。橫幅一直在，房主點「決定」可以再打開面板。
 * - 目標達成但不是「達標自動結束」（goal）：問一次「繼續一起走，還是結束」。
 * - 已結束（ended）：清楚的綠色橫幅＋旗子。
 * - 最後一天／剩 ≤7 天：小小的提醒橫幅（不問）。
 */
import { memo, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { AlarmClock, Flag, Hourglass, Trophy, type LucideIcon } from "lucide-react-native";
import { addDays, formatDateShort, todayKey } from "@paipai/core/dates";
import type { Room } from "@paipai/core/types";
import { useActions } from "@/data/store";
import { openJourneyReview } from "@/features/review";
import { haptics } from "@/lib/haptics";
import { storage } from "@/lib/storage";
import { palette, radii, useTheme } from "@/theme";
import { dur } from "@/theme/motion";
import { Button } from "@/ui/Button";
import { Mascot } from "@/ui/Mascot";
import { PressableScale } from "@/ui/PressableScale";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import type { JourneyPhase } from "./journeyPhase";
import { useT } from "@/i18n";

const EXTEND_OPTIONS = [3, 7, 14, 30];

const askKey = (room: Room, phase: JourneyPhase) => `journeyAsk:${room.id}:${phase.kind}:${room.endDate ?? "none"}`;

/** 今天問過了嗎（due 每天最多一次；goal 只問一次） */
function alreadyAsked(room: Room, phase: JourneyPhase) {
  const v = storage.getString(askKey(room, phase));
  if (!v) return false;
  return phase.kind === "goal" || v === todayKey();
}
function markAsked(room: Room, phase: JourneyPhase) {
  storage.set(askKey(room, phase), todayKey());
}

type Tone = { icon: LucideIcon; bg: string; fg: string };

export const JourneyBanner = memo(function JourneyBanner({ room, phase, admin }: { room: Room; phase: JourneyPhase; admin: boolean }) {
  const { tr } = useT();
  const { c } = useTheme();
  const [open, setOpen] = useState(false);

  // 打開房間時問房主（等畫面進場完再跳，不跟轉場搶）
  useEffect(() => {
    if (!admin || (phase.kind !== "due" && phase.kind !== "goal") || alreadyAsked(room, phase)) return;
    const t = setTimeout(() => {
      markAsked(room, phase);
      setOpen(true);
    }, 650);
    return () => clearTimeout(t);
  }, [admin, phase.kind, room.id, room.endDate]); // eslint-disable-line react-hooks/exhaustive-deps

  let tone: Tone | null = null;
  let title = "";
  let line = "";
  if (phase.kind === "ended") {
    tone = { icon: Flag, bg: palette.leaf50, fg: palette.leaf600 };
    title = tr("room.endedBannerTitle");
    line = tr("room.endedBannerBody");
  } else if (phase.kind === "due") {
    tone = { icon: AlarmClock, bg: palette.coral100, fg: palette.coral700 };
    title = tr("room.dueTitle");
    line = admin ? tr("room.dueBodyAdmin", { overdue: phase.overdue }) : tr("room.dueBodyMember");
  } else if (phase.kind === "goal") {
    tone = { icon: Trophy, bg: palette.sun100, fg: palette.sun700 };
    title = tr("room.goalTitle");
    line = admin ? tr("room.goalBodyAdmin") : tr("room.dueBodyMember");
  } else if (phase.kind === "last") {
    tone = { icon: Hourglass, bg: palette.sun100, fg: palette.sun700 };
    title = tr("room.lastDayBanner");
  } else if (phase.kind === "ending") {
    tone = { icon: Hourglass, bg: palette.sea50, fg: palette.sea600 };
    title = tr("room.endingBanner", { left: phase.left });
  }
  if (!tone) return null;
  const Icon = tone.icon;
  const decide = admin && (phase.kind === "due" || phase.kind === "goal");

  return (
    <>
      <Animated.View entering={FadeIn.duration(dur.fast)} style={[styles.banner, { backgroundColor: tone.bg }]} testID={`journey-banner-${phase.kind}`}>
        <View style={[styles.icon, { backgroundColor: c.surface }]}>
          <Icon size={18} color={tone.fg} strokeWidth={2.5} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" style={{ color: tone.fg }}>
            {title}
          </Text>
          {!!line && (
            <Text variant="caption" style={{ color: palette.ink700, marginTop: 2 }}>
              {line}
            </Text>
          )}
        </View>
        {phase.kind === "ended" && (
          <PressableScale haptic="light" onPress={() => openJourneyReview(room.id)} accessibilityLabel={tr("room.seeReview")} style={[styles.decide, { backgroundColor: tone.fg }]} testID="journey-review">
            <Text variant="callout" style={{ color: "#fff", fontWeight: "800" }}>
              {tr("room.seeReview")}
            </Text>
          </PressableScale>
        )}
        {decide && (
          <PressableScale haptic="light" onPress={() => setOpen(true)} accessibilityLabel={tr("room.dueBannerAction")} style={[styles.decide, { backgroundColor: tone.fg }]} testID="journey-decide">
            <Text variant="callout" style={{ color: "#fff", fontWeight: "800" }}>
              {tr("room.dueBannerAction")}
            </Text>
          </PressableScale>
        )}
      </Animated.View>
      {decide && <JourneyDueSheet room={room} phase={phase} open={open} onClose={() => setOpen(false)} />}
    </>
  );
});

function JourneyDueSheet({ room, phase, open, onClose }: { room: Room; phase: JourneyPhase; open: boolean; onClose: () => void }) {
  const { tr } = useT();
  const { c } = useTheme();
  const actions = useActions();
  const toast = useToast();
  const [days, setDays] = useState(7);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const goal = phase.kind === "goal";

  useEffect(() => {
    if (!open) setConfirmEnd(false);
  }, [open]);

  const fail = (r: { ok: boolean; error?: string }) => {
    if (r.ok) return false;
    haptics.warning();
    toast(r.error ?? tr("roomSettings.didntSaveTryAgain"));
    return true;
  };

  const extend = () => {
    const today = todayKey();
    const from = room.endDate && room.endDate > today ? room.endDate : today;
    const endDate = addDays(from, days);
    if (fail(actions.updateRoomSettings(room.id, { endDate }))) return;
    haptics.success();
    toast(tr("room.extendedTo", { date: formatDateShort(endDate) }));
    onClose();
  };

  const end = () => {
    if (!confirmEnd) {
      haptics.warning();
      setConfirmEnd(true);
      return;
    }
    if (fail(actions.endJourney(room.id))) return;
    haptics.success();
    toast(tr("roomSettings.journeyCompleteGreatWorkEveryone"));
    onClose();
    // 結束了：接著問最後感想、看這段旅程的回顧（M4 的回顧頁；面板關完再推，不跟關閉動畫搶）
    setTimeout(() => openJourneyReview(room.id), 320);
  };

  return (
    <Sheet open={open} onClose={onClose} testID="journey-due-sheet">
      <View style={{ alignItems: "center" }}>
        <Mascot mood={goal ? "clap" : "wave"} size={84} />
        <Text variant="headline" align="center" style={{ marginTop: 8 }}>
          {goal ? tr("room.goalTitle") : tr("room.dueTitle")}
        </Text>
        <Text variant="callout" color="textMuted" align="center" style={{ marginTop: 6, marginBottom: 18 }}>
          {goal ? tr("room.goalBodyAdmin") : tr("room.dueBodyAdmin", { overdue: phase.kind === "due" ? phase.overdue : 0 })}
        </Text>
      </View>

      {!goal && (
        <>
          <Text variant="caption" color="textMuted" style={{ fontWeight: "700", marginBottom: 8 }}>
            {tr("room.extendHowLong")}
          </Text>
          <View style={styles.chips} accessibilityRole="radiogroup">
            {EXTEND_OPTIONS.map((n) => {
              const on = n === days;
              return (
                <PressableScale
                  key={n}
                  haptic="select"
                  scaleTo={0.94}
                  onPress={() => setDays(n)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={tr("room.extendChip", { n })}
                  style={[styles.chip, { backgroundColor: on ? palette.sea500 : c.surfaceMuted }]}
                  testID={`journey-extend-${n}`}
                >
                  <Text variant="callout" style={{ color: on ? "#fff" : c.text, fontWeight: "800" }}>
                    {tr("room.extendChip", { n })}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        </>
      )}

      <View style={{ gap: 10, marginTop: 16 }}>
        {goal ? (
          <Button title={tr("room.keepGoing")} onPress={() => (haptics.light(), onClose())} testID="journey-keep-going" />
        ) : (
          <Button title={tr("room.extendDays", { n: days })} onPress={extend} testID="journey-extend" />
        )}
        <Button title={confirmEnd ? tr("room.endConfirm") : tr("room.endHere")} variant={confirmEnd ? "danger" : "secondary"} onPress={end} testID="journey-end" />
        {!goal && (
          <PressableScale haptic="light" onPress={onClose} accessibilityLabel={tr("room.decideLater")} style={styles.later} testID="journey-due-later">
            <Text variant="callout" color="textMuted" style={{ fontWeight: "700" }}>
              {tr("room.decideLater")}
            </Text>
          </PressableScale>
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: 16, marginTop: 4, marginBottom: 4, paddingVertical: 12, paddingHorizontal: 12, borderRadius: radii.lg },
  icon: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  decide: { height: 36, paddingHorizontal: 14, borderRadius: radii.pill, justifyContent: "center" },
  chips: { flexDirection: "row", gap: 8 },
  chip: { flex: 1, height: 44, borderRadius: radii.pill, alignItems: "center", justifyContent: "center" },
  later: { height: 44, alignItems: "center", justifyContent: "center" },
});
