/**
 * 示範模式的資料引擎（只在 EXPO_PUBLIC_DEMO=1 的建置裡載入，見 demo-flag.ts）。
 *
 * - 資料：@paipai/core 的示範 seed（和網頁版示範模式同一份），存在 MMKV（關掉再開還在）。
 * - 動作：core 的 buildBaseActions 直接在手機上套用（不連 Supabase、沒有待送佇列）。
 * - 照片：seed 裡的 SVG 假照片換成 App 內建的範例照片（mobile/assets/demo，程式畫的風景，沒有真人）；
 *   示範模式拍的照片直接用本機 file://。
 * - 重設：app.paipai.social://demo（app/demo.tsx）或「登出」都會回到全新的示範資料。
 */
import { Image, Platform } from "react-native";
import { Asset } from "expo-asset";
import { addDays, todayKey } from "@paipai/core/dates";
import { createSeed, SEED_VERSION } from "@paipai/core/mock/seed";
import { buildBaseActions, demoBuildOptions, type PrototypeActions } from "@paipai/core/store/actions";
import type { PrototypeState } from "@paipai/core/types";
import { storage } from "@/lib/storage";

const STATE_KEY = "demo:state";

/* eslint-disable @typescript-eslint/no-require-imports */
const PHOTOS: number[] = [
  require("../../assets/demo/photo-1.jpg"),
  require("../../assets/demo/photo-2.jpg"),
  require("../../assets/demo/photo-3.jpg"),
  require("../../assets/demo/photo-4.jpg"),
  require("../../assets/demo/photo-5.jpg"),
  require("../../assets/demo/photo-6.jpg"),
  require("../../assets/demo/photo-7.jpg"),
  require("../../assets/demo/photo-8.jpg"),
];
/* eslint-enable @typescript-eslint/no-require-imports */

/** 範例照片的參照（`demo:<n>`）→ expo-image 可以用的 uri（和 expo-image 處理 require() 圖片的方式相同） */
export function demoPhotoUri(ref: string): string | null {
  const n = Number(ref.slice(5));
  const mod = PHOTOS[(Number.isFinite(n) ? n : 0) % PHOTOS.length];
  // 網頁版（react-native-web）沒有 Image.resolveAssetSource：改用 expo-asset 取得打包後的網址
  if (Platform.OS === "web") return Asset.fromModule(mod).uri ?? null;
  return Image.resolveAssetSource(mod)?.uri ?? null;
}

/** 模擬器沒有相機時，快門拍到的「照片」 */
export function demoSamplePhoto(i = Math.floor(Math.random() * PHOTOS.length)): { uri: string; width: number; height: number } {
  return { uri: demoPhotoUri(`demo:${i}`) ?? "", width: 720, height: 720 };
}

/** seed 的 SVG 假照片（data:image/svg+xml）→ demo:<n>（同一張 SVG 永遠對到同一張範例照片） */
function withDemoPhotos(state: PrototypeState): PrototypeState {
  const json = JSON.stringify(state).replace(/"data:image\/svg\+xml[^"]*"/g, (m) => {
    let h = 0;
    for (let i = 0; i < m.length; i++) h = (h * 31 + m.charCodeAt(i)) >>> 0;
    return `"demo:${h % PHOTOS.length}"`;
  });
  return JSON.parse(json) as PrototypeState;
}

/**
 * 示範資料的小調整（只在 App 的示範建置；網頁版的 seed 不動）：
 * 「30 天完成個人網站」的結束日改成前天、我也是管理員 → 看得到「已到期」徽章、房間橫幅、延長／結束面板（E2E 04）。
 */
function withDemoTweaks(state: PrototypeState): PrototypeState {
  const room = state.rooms.find((r) => r.id === "room-web");
  if (!room) return state;
  const end = addDays(todayKey(), -2);
  const start = room.startDate > end ? addDays(end, -29) : room.startDate;
  return {
    ...state,
    rooms: state.rooms.map((r) => (r.id === room.id ? { ...r, startDate: start, endDate: end } : r)),
    members: state.members.map((m) => (m.roomId === room.id && m.userId === state.currentUserId ? { ...m, role: "admin" } : m)),
  };
}

export const freshDemoState = () => withDemoTweaks(withDemoPhotos(createSeed()));

function load(): PrototypeState {
  try {
    const raw = storage.getString(STATE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as PrototypeState;
      if (s.version === SEED_VERSION) return s;
    }
  } catch {
    /* 壞掉就重建 */
  }
  return freshDemoState();
}

/* ───────── 單例（DataProvider 與 auth 的「登出」共用） ───────── */

let state: PrototypeState = load();
const listeners = new Set<(s: PrototypeState) => void>();

function commit(next: PrototypeState) {
  state = next;
  try {
    storage.set(STATE_KEY, JSON.stringify(next));
  } catch {
    /* 存不下就只留在記憶體 */
  }
  listeners.forEach((l) => l(next));
}

export const demo = {
  get: () => state,
  subscribe(l: (s: PrototypeState) => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  /** 回到全新的示範資料 */
  reset: () => commit(freshDemoState()),
  /** 測試用：把示範使用者切成 Plus／免費（app.paipai.social://demo?plus=1） */
  setPlus: (on: boolean) => {
    const s = demo.get();
    commit({ ...s, profiles: s.profiles.map((p) => (p.id === s.currentUserId ? { ...p, plan: on ? "plus" : "free", planUntil: on ? new Date(Date.now() + 30 * 86400000).toISOString() : null } : p)) });
  },
};

function buildDemoActions(): PrototypeActions {
  const base = buildBaseActions(demo.get, commit, demoBuildOptions);
  return {
    ...base,
    joinRoom: (code) => {
      const res = base.joinRoom(code);
      const roomName = res.ok && res.roomId ? state.rooms.find((r) => r.id === res.roomId)?.name : undefined;
      return Promise.resolve({ ...res, roomName });
    },
    resetPrototype: demo.reset,
    async deleteAccount() {
      demo.reset();
      return { ok: true };
    },
  };
}

let actions: PrototypeActions | null = null;
export function demoActions(): PrototypeActions {
  return (actions ??= buildDemoActions());
}
