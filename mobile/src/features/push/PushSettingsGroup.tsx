import { Smartphone } from "lucide-react-native";
import { Group, ICON, SwitchRow } from "@/features/settings/ui";
import { useAuth } from "@/lib/auth";
import { haptics } from "@/lib/haptics";
import { useToast } from "@/ui/Toast";
import { disablePush, enablePush, openPushSettings } from "./actions";
import { usePushStatus } from "./index";
import { useT } from "@/i18n";

/**
 * 設定 › 通知與敲一下 ›「推播」群組：這台裝置要不要收推播（朋友剛拍了、被敲一下、每日提醒、聊天…）。
 * 開：需要時跳系統權限詢問 → token 存到伺服器；系統設定裡關掉了 → 帶去系統設定。關：刪掉伺服器上的 token。
 */
export function PushSettingsGroup() {
  const { tr } = useT();
  const toast = useToast();
  const { userId } = useAuth();
  const st = usePushStatus();

  const blocked = st.permission?.status === "denied" && !st.permission.canAskAgain;
  const granted = st.permission?.status === "granted";
  const on = !st.unsupported && granted && st.enabledPref;

  let subtitle: string;
  if (st.unsupported === "simulator") subtitle = tr("push.simulatorsCantGetPushNotifications");
  else if (st.unsupported === "no-firebase") subtitle = tr("push.pushIsntOnInThis");
  else if (st.unsupported) subtitle = tr("push.thisDeviceDoesntSupportPush");
  else if (!st.permission) subtitle = tr("push.loading");
  else if (blocked && st.enabledPref) subtitle = tr("push.turnedOffInSystemSettings");
  else if (on && st.registered) subtitle = tr("push.getNotifiedForFreshPhotos");
  else if (on) subtitle = tr("push.onSetupWillFinishOnce");
  else subtitle = tr("push.offNotificationsStayInThe");

  const change = async (v: boolean) => {
    if (!userId) return;
    if (!v) {
      await disablePush();
      return toast(tr("push.pushNotificationsOffForThis"));
    }
    if (blocked) {
      toast(tr("push.pleaseAllowPaipaiToSend"));
      return openPushSettings();
    }
    const r = await enablePush(userId);
    if (r === "on") {
      haptics.success();
      toast(tr("push.pushNotificationsOn"));
    } else if (r === "blocked") {
      toast(tr("push.pleaseAllowPaipaiToSend"));
      openPushSettings();
    } else if (r === "denied") {
      haptics.warning();
      toast(tr("push.notificationsNotAllowedYouCan"));
    } else if (r === "error") {
      haptics.warning();
      toast(tr("push.couldntTurnOnPushRight"));
    }
  };

  return (
    <Group title={tr("push.pushNotifications")} footer={tr("push.whileTheAppIsOpen")}>
      <SwitchRow
        icon={Smartphone}
        iconColor={on ? ICON.coral : ICON.gray}
        title={tr("push.pushToThisDevice")}
        subtitle={subtitle}
        on={on}
        disabled={!!st.unsupported || !st.permission || st.busy || !userId}
        onChange={(v) => void change(v)}
      />
    </Group>
  );
}
