import { Linking } from "react-native";
import {
  getPushPermission,
  pushUnsupportedReason,
  registerDevice,
  requestPushPermission,
  setPushEnabledPref,
  unregisterDevice,
} from "@/lib/push";
import { pushStatus } from "./state";

export type EnableResult = "on" | "denied" | "blocked" | "unsupported" | "error";

/**
 * 打開這台裝置的推播：記住「開」→ 需要時跳系統權限詢問 → 把 token 存到伺服器。
 * - "blocked"：系統設定裡關掉了（不能再問）→ 呼叫端可以 openPushSettings()
 * - "denied"：這次按了不允許
 * - "error"：拿不到 token 或存不到伺服器（離線、Firebase／APNs 設定不完整）
 */
export async function enablePush(userId: string): Promise<EnableResult> {
  const unsupported = pushUnsupportedReason();
  if (unsupported) return "unsupported";
  pushStatus.set({ busy: true });
  try {
    setPushEnabledPref(true);
    let perm = await getPushPermission();
    if (perm.status !== "granted") {
      if (perm.status === "denied" && !perm.canAskAgain) {
        pushStatus.set({ permission: perm, enabledPref: true, registered: false });
        return "blocked";
      }
      perm = await requestPushPermission();
    }
    pushStatus.set({ permission: perm, enabledPref: true });
    if (perm.status !== "granted") {
      pushStatus.set({ registered: false });
      return perm.canAskAgain ? "denied" : "blocked";
    }
    const ok = await registerDevice(userId, { force: true }).catch(() => false);
    pushStatus.set({ registered: ok });
    return ok ? "on" : "error";
  } finally {
    pushStatus.set({ busy: false });
  }
}

/** 關掉這台裝置的推播（通知照樣留在 App 裡）：刪掉伺服器上的 token、記住「關」 */
export async function disablePush(): Promise<void> {
  pushStatus.set({ busy: true });
  try {
    setPushEnabledPref(false);
    await unregisterDevice();
    pushStatus.set({ enabledPref: false, registered: false });
  } finally {
    pushStatus.set({ busy: false });
  }
}

/** 系統設定裡這個 App 的頁面（使用者之前按了不允許） */
export function openPushSettings() {
  void Linking.openSettings().catch(() => undefined);
}
