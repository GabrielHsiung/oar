import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { dark, light, type ColorScheme } from "./tokens";

export * from "./tokens";

interface Theme {
  scheme: "light" | "dark";
  c: ColorScheme;
}

const ThemeContext = createContext<Theme>({ scheme: "light", c: light });

/**
 * 主題：跟著系統深淺色。
 * M0 先固定淺色為主（品牌色在淺色最好看）；深色 token 已備好，要開只改 FOLLOW_SYSTEM。
 */
const FOLLOW_SYSTEM = false;

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const scheme: "light" | "dark" = FOLLOW_SYSTEM && system === "dark" ? "dark" : "light";
  const value = useMemo<Theme>(() => ({ scheme, c: scheme === "dark" ? dark : light }), [scheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
