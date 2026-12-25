import "@/lib/core-platform";
import { useEffect } from "react";
import { Platform, StyleSheet } from "react-native";
import { Stack, useRootNavigationState, useRouter, useSegments, type Href } from "expo-router";
import { PUSH_ANIMATION, screenLayout } from "@/features/nav/screenLayout";
import * as SplashScreen from "expo-splash-screen";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { ReducedMotionConfig, ReduceMotion } from "react-native-reanimated";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DataProvider } from "@/data/store";
import { SyncErrorToast } from "@/data/SyncErrorToast";
import { PomodoroDriver } from "@/features/pomodoro";
import { PushProvider } from "@/features/push";
import { PokeKnock } from "@/features/social/PokeKnock";
import { WidgetSync } from "@/features/widgets/WidgetSync";
import { AuthProvider, useAuth } from "@/lib/auth";
import { useIntroSeen } from "@/features/onboarding/seen";
import { ThemeProvider, useTheme } from "@/theme";
import { ToastProvider } from "@/ui/Toast";
import { InstallHint } from "@/features/web/InstallHint";

// Splash 留到「登入狀態讀完」才關；快照是 MMKV 同步讀，所以關掉時畫面已經是上次的樣子（不出現轉圈頁）
void SplashScreen.preventAutoHideAsync().catch(() => undefined);
SplashScreen.setOptions({ duration: 220, fade: true });

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      {/*
        Reanimated 的動畫不要因為系統「移除動畫」而改走瞬間完成的路：那條路上 entering 進場動畫偶爾停在起點（透明），
        E2E（模擬器動畫速度 0）實測房間首頁上半部、冷開機登入頁整塊看不見。大的動作（場景、轉場、拖曳）各元件自己用
        useReducedMotion()（讀系統設定，不受這裡影響）判斷要不要省略，所以「減少動態」的使用者照樣看不到大動作。
      */}
      <ReducedMotionConfig mode={ReduceMotion.Never} />
      <SafeAreaProvider>
        <KeyboardProvider>
          <ThemeProvider>
            <AuthProvider>
              <DataProvider>
                <>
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
                      {/* 網頁版：iPhone Safari 還沒加到主畫面時提示一次（原生不顯示） */}
                      <InstallHint />
                    </PushProvider>
                  </ToastProvider>
                </>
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
  const introSeen = useIntroSeen();
  const { c } = useTheme();

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  // 沒登入時一打開的網址是「/」（相機，受保護）→ Stack.Protected 不會自己轉走，畫面會整片空白。
  // 所以自己導：還沒看過介紹 → /intro；看過 → 登入頁。登入後如果還停在介紹／登入頁 → 回相機。
  const segments = useSegments();
  const router = useRouter();
  const navReady = !!useRootNavigationState()?.key;
  useEffect(() => {
    if (!ready || !navReady) return;
    const top = segments[0] as string | undefined;
    if (top === "auth") return; // Google 登入回 App 的深連結自己處理
    const inPublic = top === "intro" || top === "(auth)";
    if (!session) {
      const want = introSeen ? "(auth)" : "intro";
      if (top !== want) {
        // 網頁版：沒登入就打開邀請連結（/join?code=…）→ 先記下來，登入後直接回到加入頁
        if (Platform.OS === "web" && !inPublic) rememberWebReturn();
        router.replace(introSeen ? "/login" : "/intro");
      }
    } else if (inPublic) {
      router.replace((Platform.OS === "web" && takeWebReturn()) || "/");
    }
  }, [ready, navReady, session, introSeen, segments, router]);

  if (!ready) return null;

  return (
    <Stack screenLayout={screenLayout} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: "fade" }}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(tabs)" />
        {/* 限時動態是透明 modal（下滑跟手關閉時看得到後面的畫面）；動態、探索是底部分頁（app/(tabs)） */}
        <Stack.Screen
          name="story/[userId]"
          options={{ presentation: "transparentModal", animation: "fade", animationDuration: 160, contentStyle: { backgroundColor: "transparent" }, gestureEnabled: false }}
        />
        {/* 我 › 設定子頁（原生 push、右滑返回；子頁的轉場在 app/settings/_layout.tsx）；Plus 是 modal（RN-UX §6.8／§6.9） */}
        <Stack.Screen name="settings" options={{ animation: PUSH_ANIMATION, gestureEnabled: true }} />
        <Stack.Screen name="plus" options={{ presentation: "modal", animation: "slide_from_bottom", gestureEnabled: true, gestureDirection: "vertical" }} />
        {/* 房間（RN-UX §6.2，原生 push；裡面的設定／初衷在 app/room/[roomId]/_layout.tsx）；建房與加入是 modal（§6.6／§6.7） */}
        <Stack.Screen name="room/[roomId]" options={{ animation: PUSH_ANIMATION, gestureEnabled: true }} />
        <Stack.Screen name="room/new" options={{ presentation: "modal", animation: "slide_from_bottom", gestureEnabled: true, gestureDirection: "vertical" }} />
        <Stack.Screen name="join" options={{ presentation: "modal", animation: "slide_from_bottom", gestureEnabled: true, gestureDirection: "vertical" }} />
        <Stack.Screen name="join/[code]" options={{ presentation: "modal", animation: "slide_from_bottom", gestureEnabled: true, gestureDirection: "vertical" }} />
      </Stack.Protected>
      {/* 沒登入：第一次先看介紹（左右滑 4 頁），看完／略過才到登入頁（src/features/onboarding） */}
      <Stack.Protected guard={!session && !introSeen}>
        <Stack.Screen name="intro" options={{ animation: "fade" }} />
      </Stack.Protected>
      <Stack.Protected guard={!session && introSeen}>
        <Stack.Screen name="(auth)" options={{ animation: "fade" }} />
      </Stack.Protected>
      {/* Google 登入回 App 的深連結（app.paipai.social://auth/callback）：兩種狀態都要能進來 */}
      <Stack.Screen name="auth/callback" options={{ animation: "none" }} />
    </Stack>
  );
}

/** 網頁版：登入前想去的頁面（只記邀請／加入連結） */
const RETURN_KEY = "paipai:return";
function rememberWebReturn() {
  try {
    const path = window.location.pathname + window.location.search;
    if (/^\/join(\/|\?|$)/.test(path)) window.sessionStorage.setItem(RETURN_KEY, path);
  } catch {
    /* 沒有 sessionStorage：登入後回相機 */
  }
}
function takeWebReturn(): Href | null {
  try {
    const path = window.sessionStorage.getItem(RETURN_KEY);
    window.sessionStorage.removeItem(RETURN_KEY);
    return path ? (path as Href) : null;
  } catch {
    return null;
  }
}

const styles = StyleSheet.create({ root: { flex: 1 } });
