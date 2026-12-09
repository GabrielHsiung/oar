import { createMMKV } from "react-native-mmkv";
import { prefixedKV, type StoredJob } from "@paipai/core/store/outbox-core";
import type { FlagStore, SnapshotStore } from "@paipai/core/store/live-engine";
import type { PrototypeState } from "@paipai/core/types";
import { storage } from "@/lib/storage";

/**
 * 同步引擎在 App 上的本機儲存：
 * - 待送佇列＋離線照片索引：**獨立的 MMKV（id "paipai-outbox"）**。登出時 auth.tsx 會 clearAll 主要的
 *   MMKV（快照、偏好），但佇列要留著：同一個人登入回來會接著送，換別人登入時 Outbox 才丟掉別人的工作。
 * - 快照、旗標：主要的 MMKV（登出清掉）。
 */
export const outboxStorage = createMMKV({ id: "paipai-outbox" });

export const jobStore = prefixedKV<StoredJob>(outboxStorage, "job:", (j) => j.key);

const SNAPSHOT_VERSION = 2;
const SNAP_PREFIX = "snapshot:";
const snapshotKey = (uid: string) => `${SNAP_PREFIX}v${SNAPSHOT_VERSION}:${uid}`;

export const snapshotStore: SnapshotStore = {
  read(uid) {
    // M0 的 v1 快照（只有 12 張表）也拿來先畫，背景讀完就換成完整的
    const raw = storage.getString(snapshotKey(uid)) ?? storage.getString(`${SNAP_PREFIX}v1:${uid}`);
    if (!raw) return null;
    try {
      const v = JSON.parse(raw) as { state: PrototypeState; syncedAt?: number } | PrototypeState;
      return "state" in v ? v.state : v;
    } catch {
      return null;
    }
  },
  write(uid, state) {
    try {
      storage.set(snapshotKey(uid), JSON.stringify({ state, syncedAt: Date.now() }));
    } catch {
      /* 存不下就算了 */
    }
  },
  clear() {
    for (const k of storage.getAllKeys()) if (k.startsWith(SNAP_PREFIX)) storage.remove(k);
  },
};

export const flagStore: FlagStore = {
  get: (k) => storage.getString(k) ?? null,
  set: (k, v) => {
    if (v === null) storage.remove(k);
    else storage.set(k, v);
  },
};
