import { memo, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { formatStopwatch } from "@paipai/core/format";
import { sessionElapsedSeconds } from "@paipai/core/selectors";
import type { Task, TaskSession } from "@paipai/core/types";
import { haptics } from "@/lib/haptics";
import { palette, radii, shadow } from "@/theme";
import { PressableScale } from "@/ui/PressableScale";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { useSocialStore } from "@/features/social/bridge";
import { PhotoImage } from "@/features/social/PhotoImage";
import { knockHaptic } from "@/features/social/PokeButton";
import { pokeAvailability, pokeRoomFor, useCountdown, waitLabel } from "@/features/social/poke";
import { tr, useT } from "@/i18n";


/**
 * 限時動態的 LIVE 卡（RN-UX §5.7）：出發照拍立得（微晃）＋「閱讀 · 前進中」＋大計時數字（自己跳秒）
 * ＋大按鈕「幫他加油 🔥」（＝敲一下帶「加油 🔥」；送出後變「再加油一次」，一樣遵守對方的間隔設定）。
 */
export const LiveCard = memo(function LiveCard({
  session,
  task,
  userId,
  roomIds,
  name,
  active,
  size,
}: {
  session: TaskSession;
  task: Task | undefined;
  userId: string;
  roomIds: string[];
  name: string;
  /** 是不是目前這一張（不是的話不跳秒） */
  active: boolean;
  size: number;
}) {
  const { tr } = useT();
  const reduce = useReducedMotion();
  const wob = useSharedValue(0);
  useEffect(() => {
    if (reduce || !active) return;
    wob.value = withRepeat(withSequence(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }), withTiming(-1, { duration: 1400, easing: Easing.inOut(Easing.sin) })), -1, true);
  }, [active, reduce, wob]);
  const tilt = useAnimatedStyle(() => ({ transform: [{ rotate: `${-2 + wob.value * 1.6}deg` }, { translateY: wob.value * 2 }] }));
  const paused = session.status !== "running";
  const photo = session.startPhoto ?? null;

  return (
    <View style={[styles.wrap, { width: size }]}>
      <Animated.View style={[styles.polaroid, shadow("float", palette.black), tilt]}>
        {photo ? (
          <PhotoImage photoRef={photo} style={{ width: size * 0.62, height: size * 0.62, borderRadius: 4 }} />
        ) : (
          <View style={[styles.noPhoto, { width: size * 0.62, height: size * 0.62 }]}>
            <Text style={{ fontSize: 44 }}>⏱️</Text>
          </View>
        )}
        {!!session.startNote && (
          <Text variant="caption" numberOfLines={1} style={{ color: palette.ink700, marginTop: 8, maxWidth: size * 0.58 }}>
            {session.startNote}
          </Text>
        )}
      </Animated.View>
      <View style={styles.liveRow}>
        <View style={styles.liveDot} />
        <Text variant="callout" style={{ color: palette.white, fontWeight: "700" }}>
          {task?.title ?? tr("common.tasks")} · {paused ? tr("stories.takingABreak") : tr("common.onTheMove")}
        </Text>
      </View>
      <Elapsed session={session} ticking={active && !paused} />
      <CheerButton userId={userId} roomIds={roomIds} session={session} name={name} />
    </View>
  );
});

function Elapsed({ session, ticking }: { session: TaskSession; ticking: boolean }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [ticking]);
  return (
    <Text tabular style={styles.timer} accessibilityRole="timer">
      {formatStopwatch(sessionElapsedSeconds(session))}
    </Text>
  );
}

function CheerButton({ userId, roomIds, session, name }: { userId: string; roomIds: string[]; session: TaskSession; name: string }) {
  const { tr } = useT();
  const { state, actions } = useSocialStore();
  const toast = useToast();
  const [sent, setSent] = useState(0);
  const target = { userId, roomIds, session };
  const avail = state ? pokeAvailability(state, target) : ({ kind: "noRoom" } as const);
  const left = useCountdown(avail.kind === "wait" ? avail.until : null);
  const waiting = avail.kind === "wait" && left > 0;
  const refuse = avail.kind === "refuse" || avail.kind === "blocked";
  const disabled = refuse || waiting || avail.kind === "noRoom";

  const cheer = () => {
    if (!state) return;
    const roomId = pokeRoomFor(state, target);
    if (!roomId) return;
    const r = actions.nudge(roomId, userId, tr("stories.youGotThis"));
    if (!r.ok) {
      haptics.warning();
      return toast(r.error);
    }
    knockHaptic();
    toast(tr("stories.cheeredOn", { name }));
    setSent((n) => n + 1);
  };

  return (
    <PressableScale
      haptic={false}
      scaleTo={0.94}
      disabled={disabled}
      onPress={cheer}
      style={[styles.cheer, { backgroundColor: disabled ? "rgba(255,255,255,0.18)" : palette.sun400 }]}
      accessibilityLabel={tr("stories.cheerOn", { name })}
    >
      <Text variant="bodyStrong" tabular={waiting} style={{ color: disabled ? palette.white : palette.ink900, fontSize: 17 }}>
        {refuse ? tr("stories.isntAcceptingCheersRightNow", { name }) : waiting ? waitLabel(left) : sent ? tr("stories.cheerAgain") : tr("stories.cheerThemOn")}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center" },
  polaroid: { backgroundColor: "#fffdf8", padding: 8, paddingBottom: 14, borderRadius: 8, alignItems: "center" },
  noPhoto: { backgroundColor: palette.sea100, alignItems: "center", justifyContent: "center", borderRadius: 4 },
  liveRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 26 },
  liveDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: palette.coral400 },
  timer: { color: palette.white, fontSize: 48, lineHeight: 58, fontWeight: "800", marginTop: 6 },
  cheer: { marginTop: 22, height: 56, paddingHorizontal: 28, borderRadius: radii.lg, alignItems: "center", justifyContent: "center", minWidth: 220 },
});
