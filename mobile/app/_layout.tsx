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
import { PomodoroDriver } from "@/features/pomodoro";
import { PushProvider } from "@/features/push";
import { PokeKnock } from "@/features/social/PokeKnock";
import { WidgetSync } from "@/features/widgets/WidgetSync";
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
                    {/* 桌面小工具（M3）：資料變了就更新 Android／iOS 小工具 */}
                    <WidgetSync />
                    {/* 番茄鐘：到點自動暫停／繼續（從時間戳算，背景也準）＋本機通知（src/features/pomodoro） */}
                    <PomodoroDriver />
                    {/* 推播（M3）：權限、token、前景橫幅、點通知跳轉（src/features/push） */}
                    <PushProvider>
                      <RootStack />
                      {/* 收到敲一下：海豹叩叩＋雙觸感的頂部卡片（取代預設橫幅，src/features/social/PokeKnock） */}
                      <PokeKnock />
                    </PushProvider>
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
        {/* 我 › 設定子頁（原生 push、右滑返回；子頁的轉場在 app/settings/_layout.tsx）；Plus 是 modal（RN-UX §6.8／§6.9） */}
        <Stack.Screen name="settings" options={{ animation: "slide_from_right", gestureEnabled: true }} />
        <Stack.Screen name="plus" options={{ presentation: "modal", animation: "slide_from_bottom", gestureEnabled: true, gestureDirection: "vertical" }} />
        {/* 房間（RN-UX §6.2，原生 push；裡面的設定／初衷在 app/room/[roomId]/_layout.tsx）；建房與加入是 modal（§6.6／§6.7） */}
        <Stack.Screen name="room/[roomId]" options={{ animation: "slide_from_right", gestureEnabled: true }} />
        {/* 公開房間（RN-UX §2.2 explore，原生 push） */}
        <Stack.Screen name="explore" options={{ animation: "slide_from_right", gestureEnabled: true }} />
        <Stack.Screen name="room/new" options={{ presentation: "modal", animation: "slide_from_bottom", gestureEnabled: true, gestureDirection: "vertical" }} />
        <Stack.Screen name="join" options={{ presentation: "modal", animation: "slide_from_bottom", gestureEnabled: true, gestureDirection: "vertical" }} />
        <Stack.Screen name="join/[code]" options={{ presentation: "modal", animation: "slide_from_bottom", gestureEnabled: true, gestureDirection: "vertical" }} />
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
