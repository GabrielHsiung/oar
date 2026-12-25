import { useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { syncOAuthName } from "@paipai/core/auth/oauth-name";
import { Redirect, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/lib/auth";
import { googleInFlight } from "@/lib/google";
import { supabase } from "@/lib/supabase";
import { useTheme } from "@/theme";
import { Mascot } from "@/ui/Mascot";
import { Text } from "@/ui/Text";
import { useT } from "@/i18n";

/**
 * app.paipai.social://auth/callback?code=…
 * 正常情況由 lib/google.ts（openAuthSessionAsync 的結果）換登入；Android 有時會改由深連結打開這一頁，
 * 這時若沒有登入流程在跑，就在這裡用 code 換 session。換好（或已經登入）就回首頁。
 */
export default function AuthCallback() {
  const { tr } = useT();
  const { session } = useAuth();
  const { c } = useTheme();
  const { code } = useLocalSearchParams<{ code?: string }>();
  const tried = useRef(false);
  // 換不成功（code 過期、已經用過）：8 秒後回登入頁，不要卡在這裡
  const [giveUp, setGiveUp] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setGiveUp(true), 8000);
    return () => clearTimeout(t);
  }, []);

  // 網頁版：已經登入時也要換（設定 › 連結 Google 會整頁轉回這裡），換完才離開
  const [exchanged, setExchanged] = useState(false);
  const web = Platform.OS === "web";
  useEffect(() => {
    if ((session && !web) || tried.current || !code) return;
    tried.current = true;
    const t = setTimeout(() => {
      if (googleInFlight()) return;
      void supabase.auth
        .exchangeCodeForSession(String(code))
        .then(({ data }) => {
          // 網頁版的 Google 登入一定走這裡：第一次用 Google 時把名稱換成 Google 的名字（和 lib/google.ts 相同）
          if (Platform.OS === "web" && data.user) void syncOAuthName(supabase, data.user).catch(() => undefined);
        })
        .catch(() => undefined)
        .finally(() => setExchanged(true));
    }, 600);
    return () => clearTimeout(t);
  }, [session, code, web]);

  if ((session && (!web || exchanged)) || !code || giveUp) return <Redirect href="/" />;

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <Mascot mood="clap" size={96} />
      <Text variant="callout" color="textMuted" accessibilityRole="text" accessibilityLiveRegion="polite">
        {tr("auth.signingInWithGoogle")}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16 } });
