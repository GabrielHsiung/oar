import { memo, useEffect, useState } from "react";
import type { StyleProp, TextStyle } from "react-native";
import { sessionElapsedSeconds } from "@paipai/core/selectors";
import type { TaskSession } from "@paipai/core/types";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";

/** mm:ss，超過一小時 h:mm:ss */
export function formatElapsed(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (v: number) => String(v).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
}

/** 校正過的「現在」：本機時間＋伺服器時間差 */
export const correctedNow = (offsetMs: number) => new Date(Date.now() + offsetMs);

/**
 * 計時數字（docs/RN-UX.md §5.1）：只重繪自己。
 * 每次在「秒的邊界」更新（setTimeout 對齊，不用 setInterval 漂移），時間用伺服器時間差校正。
 * 暫停中不跑計時器。
 */
export const ElapsedText = memo(function ElapsedText({
  session,
  offsetMs,
  style,
}: {
  session: TaskSession;
  offsetMs: number;
  style?: StyleProp<TextStyle>;
}) {
  const { tr } = useT();
  const [, setTick] = useState(0);
  const running = session.status === "running";

  useEffect(() => {
    if (!running) return;
    let t: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const ms = sessionElapsedSeconds(session, correctedNow(offsetMs)) * 1000;
      const wait = 1000 - (ms % 1000) + 8;
      t = setTimeout(() => {
        setTick((n) => n + 1);
        schedule();
      }, wait);
    };
    schedule();
    return () => clearTimeout(t);
  }, [running, session, offsetMs]);

  const sec = sessionElapsedSeconds(session, correctedNow(offsetMs));
  return (
    <Text tabular accessibilityRole="timer" accessibilityLabel={tr("camera.soFar", { elapsed: formatElapsed(sec) })} style={style}>
      {formatElapsed(sec)}
    </Text>
  );
});
