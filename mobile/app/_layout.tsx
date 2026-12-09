import "@/lib/core-platform";
import { useEffect } from "react";
import { StyleSheet } from "react-native";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { DataProvider } from "@/data/store";
import { SyncErrorToast } from "@/data/SyncErrorToast";
import { AuthProvider, useAuth } from "@/lib/auth";
import { ThemeProvider, useTheme } from "@/theme";
import { ToastProvider } from "@/ui/Toast";

// Splash 留到「登入狀態讀完」才關；快照是 MMKV 同步讀，所以關掉時畫面已經是上次的樣子（不出現轉圈頁）
void SplashScreen.preventAutoHideAsync().catch(() => undefined);
SplashScreen.setOptions({ duration: 220, fade: true });

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <ThemeProvider>
            <AuthProvider>
              <DataProvider>
                <BottomSheetModalProvider>
                  <ToastProvider>
                    <SyncErrorToast />
                    <RootStack />
                  </ToastProvider>
                </BottomSheetModalProvider>
              </DataProvider>
            </AuthProvider>
          </ThemeProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** 登入守門：沒登入只看得到 (auth)，登入後只看得到 (tabs) */
function RootStack() {
  const { ready, session } = useAuth();
  const { c } = useTheme();

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!ready) return null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: "fade" }}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(tabs)" />
        {/* 社交（RN-UX §2.2）：大家的瞬間從下往上推；限時動態是透明 modal（下滑跟手關閉時看得到相機） */}
        <Stack.Screen name="feed" options={{ animation: "slide_from_bottom", gestureEnabled: true, gestureDirection: "vertical", fullScreenGestureEnabled: false }} />
        <Stack.Screen
          name="story/[userId]"
          options={{ presentation: "transparentModal", animation: "fade", animationDuration: 160, contentStyle: { backgroundColor: "transparent" }, gestureEnabled: false }}
        />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      {/* Google 登入回 App 的深連結（app.paipai.social://auth/callback）：兩種狀態都要能進來 */}
      <Stack.Screen name="auth/callback" options={{ animation: "none" }} />
    </Stack>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
