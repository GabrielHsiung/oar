import { useEffect, useRef, useState } from "react";
import type { StyleProp, TextStyle } from "react-native";
import { Text } from "./Text";

/**
 * 網頁版的數字滾動（原生用 Reanimated 的 animatedProps 改 TextInput 的文字，react-native-web 不支援，
 * 而且 <input> 在網頁上寬度固定、對不齊）：用 requestAnimationFrame 更新一般的 Text。
 */
export function WebCountUp({
  value,
  format,
  duration = 600,
  delay = 0,
  animate = true,
  style,
}: {
  value: number;
  format: (n: number) => string;
  duration?: number;
  delay?: number;
  animate?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const [shown, setShown] = useState(animate ? 0 : value);
  const from = useRef(animate ? 0 : value);
  useEffect(() => {
    if (!animate) {
      setShown(value);
      from.current = value;
      return;
    }
    const start = from.current;
    let raf = 0;
    let t0 = 0;
    const timer = setTimeout(() => {
      const step = (now: number) => {
        if (!t0) t0 = now;
        const k = Math.min(1, (now - t0) / duration);
        const eased = 1 - Math.pow(1 - k, 3);
        const v = start + (value - start) * eased;
        from.current = v;
        setShown(v);
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [value, animate, duration, delay]);
  return (
    <Text style={style} accessibilityLabel={format(value)}>
      {format(shown)}
    </Text>
  );
}
