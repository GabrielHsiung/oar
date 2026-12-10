import { useSyncExternalStore } from "react";
import { createMMKV } from "react-native-mmkv";

/**
 * 第一次打開 App 的介紹頁（onboarding）看過了沒。
 * 放在獨立的 MMKV `paipai-device`：登出時清掉的是主 MMKV，介紹不會因為登出又跑出來。
 * 設定 › 關於拍拍 ›「看看拍拍怎麼玩」可以再看一次（app/settings/intro.tsx）。
 */
const storage = createMMKV({ id: "paipai-device" });
const KEY = "intro:seen";
const listeners = new Set<() => void>();

export function introSeen(): boolean {
  try {
    return storage.getString(KEY) === "1";
  } catch {
    return true;
  }
}

export function markIntroSeen() {
  try {
    storage.set(KEY, "1");
  } catch {
    /* 存不了：下次再看一次介紹，不影響使用 */
  }
  for (const l of listeners) l();
}

/** 給 app/_layout.tsx 的守門用：看完介紹後立刻換到登入頁 */
export function useIntroSeen(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    introSeen,
    introSeen,
  );
}
