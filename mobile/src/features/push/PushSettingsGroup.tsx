import { Smartphone } from "lucide-react-native";
import { Group, ICON, SwitchRow } from "@/features/settings/ui";
import { useAuth } from "@/lib/auth";
import { haptics } from "@/lib/haptics";
import { useToast } from "@/ui/Toast";
import { disablePush, enablePush, openPushSettings } from "./actions";
import { usePushStatus } from "./index";

/**
 * 設定 › 通知與敲一下 ›「推播」群組：這台裝置要不要收推播（朋友剛拍了、被敲一下、每日提醒、聊天…）。
 * 開：需要時跳系統權限詢問 → token 存到伺服器；系統設定裡關掉了 → 帶去系統設定。關：刪掉伺服器上的 token。
 */
export function PushSettingsGroup() {
  const toast = useToast();
  const { userId } = useAuth();
  const st = usePushStatus();

  const blocked = st.permission?.status === "denied" && !st.permission.canAskAgain;
  const granted = st.permission?.status === "granted";
  const on = !st.unsupported && granted && st.enabledPref;

  let subtitle: string;
  if (st.unsupported === "simulator") subtitle = "模擬器收不到推播，請在手機上使用";
  else if (st.unsupported === "no-firebase") subtitle = "這個測試版還沒開推播";
  else if (st.unsupported) subtitle = "這台裝置不支援推播";
  else if (!st.permission) subtitle = "讀取中…";
  else if (blocked && st.enabledPref) subtitle = "系統設定裡關掉了，點一下去打開";
  else if (on && st.registered) subtitle = "朋友剛拍了、被敲一下、每日提醒會跳通知";
  else if (on) subtitle = "已開啟，連上網路後完成設定";
  else subtitle = "關閉：通知只留在 App 裡";

  const change = async (v: boolean) => {
    if (!userId) return;
    if (!v) {
      await disablePush();
      return toast("已關閉這台裝置的推播");
    }
    if (blocked) {
      toast("請在系統設定允許「拍拍」傳送通知");
      return openPushSettings();
    }
    const r = await enablePush(userId);
    if (r === "on") {
      haptics.success();
      toast("推播已開啟 🔔");
    } else if (r === "blocked") {
      toast("請在系統設定允許「拍拍」傳送通知");
      openPushSettings();
    } else if (r === "denied") {
      haptics.warning();
      toast("沒有允許通知，之後可以在這裡再打開");
    } else if (r === "error") {
      haptics.warning();
      toast("推播暫時開不起來，連上網路後會自動完成");
    }
  };

  return (
    <Group title="推播" footer="App 開著時會改成頂部的小橫幅。每個旅程的「朋友剛拍了」可以在旅程設定 › 我的通知分別關掉。">
      <SwitchRow
        icon={Smartphone}
        iconColor={on ? ICON.coral : ICON.gray}
        title="推播到這台裝置"
        subtitle={subtitle}
        on={on}
        disabled={!!st.unsupported || !st.permission || st.busy || !userId}
        onChange={(v) => void change(v)}
      />
    </Group>
  );
}
