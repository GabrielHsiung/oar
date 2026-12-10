/**
 * 相機首頁和資料層之間的薄轉接（M1 期間資料層與相機同時在做）。
 *
 * 約定的介面：
 * - mobile/src/data/store.tsx：useStore() → { state, actions, refresh, sync }，actions 名稱／簽名＝core BaseActions
 *   （startTimer(roomId, taskId, { photo, note })、finishTimer(opts)、pause／resume／cancelTimer、addRecord、
 *   saveJournal、toggleChecklistItem、toggleDailyCheck）
 * - mobile/src/lib/photos.ts：savePendingPhoto(localUri, roomId) → 照片參照（pending:… 或 sb:…）、usePhotoUri(ref)
 *
 * 用 namespace import 在載入時挑實作：資料層還沒接上時退回 M0 的唯讀 useData／usePhotoSource，
 * 寫入動作一律回傳「還沒連上」（畫面照常、不會當掉）。資料層完成後不用改這裡以外的檔案。
 */
import { useMemo } from "react";
import type { BaseActions, Result } from "@paipai/core/store/actions";
import type { PrototypeState } from "@paipai/core/types";
import * as dataModule from "@/data/store";
import * as photosModule from "@/lib/photos";
import { localized, tr } from "@/i18n";

export type CameraActions = Pick<
  BaseActions,
  "startTimer" | "finishTimer" | "pauseTimer" | "resumeTimer" | "cancelTimer" | "addRecord" | "saveJournal" | "toggleChecklistItem" | "toggleDailyCheck"
>;

export interface CameraStore {
  state: PrototypeState | null;
  actions: CameraActions;
  /** 伺服器時間 − 本機時間（ms）；資料層沒提供時為 0（QA 風險 4） */
  clockOffsetMs: number;
}

type AnyFn = (...args: never[]) => unknown;
const data = dataModule as unknown as Record<string, AnyFn | undefined>;
const photos = photosModule as unknown as Record<string, AnyFn | undefined>;

const notReady: Result = localized(() => ({ ok: false, error: tr("camera.notConnectedYetTryAgain") }));
const stubActions: CameraActions = {
  startTimer: () => notReady,
  finishTimer: () => notReady,
  pauseTimer: () => notReady,
  resumeTimer: () => notReady,
  cancelTimer: () => notReady,
  addRecord: () => notReady,
  saveJournal: () => notReady,
  toggleChecklistItem: () => notReady,
  toggleDailyCheck: () => notReady,
};

type RealStore = { state?: PrototypeState | null; actions?: Partial<CameraActions>; sync?: unknown };
const realUseStore = data.useStore as (() => RealStore) | undefined;
const m0UseData = data.useData as (<T>(sel: (snap: { state: PrototypeState | null }) => T) => T) | undefined;
const selectM0State = (snap: { state: PrototypeState | null }) => snap.state;

/** 資料層的 sync 物件裡可能叫這些名字的時間差（找到第一個數字就用） */
function offsetFrom(sync: unknown): number {
  if (!sync || typeof sync !== "object") return 0;
  const o = sync as Record<string, unknown>;
  for (const k of ["clockOffsetMs", "serverOffsetMs", "serverOffset", "clockSkewMs", "skewMs"]) {
    const v = o[k];
    if (typeof v === "number" && Number.isFinite(v)) return v;
  }
  return 0;
}

let cachedActions: { from: unknown; merged: CameraActions } | null = null;
function mergeActions(a: Partial<CameraActions> | undefined): CameraActions {
  if (!a) return stubActions;
  if (cachedActions?.from === a) return cachedActions.merged;
  const merged = { ...stubActions, ...a } as CameraActions;
  cachedActions = { from: a, merged };
  return merged;
}

function useStoreReal(): CameraStore {
  const s = realUseStore!();
  const actions = mergeActions(s.actions);
  const clockOffsetMs = offsetFrom(s.sync);
  const state = s.state ?? null;
  return useMemo(() => ({ state, actions, clockOffsetMs }), [state, actions, clockOffsetMs]);
}

function useStoreFallback(): CameraStore {
  const state = m0UseData ? m0UseData(selectM0State) : null;
  return useMemo(() => ({ state, actions: stubActions, clockOffsetMs: 0 }), [state]);
}

/** 狀態＋動作（第一次登入、還沒有快照時 state 是 null） */
export const useCameraStore: () => CameraStore = realUseStore ? useStoreReal : useStoreFallback;

/** 資料層是否已經接上（還沒接上時送出會失敗，畫面可以提示） */
export const dataLayerReady = !!realUseStore;

const selectNoData = (snap: { state: PrototypeState | null }) => snap.state === null;
/**
 * 第一次登入、手上還沒有任何資料（沒有快照）→ 畫骨架。
 * （新的 useStore() 在沒資料時會給 emptyState，所以要直接看 snapshot.state 是不是 null）
 */
export function useNoData(): boolean {
  return m0UseData ? m0UseData(selectNoData) : false;
}

/* ───────── 照片 ───────── */

type SaveFn = (localUri: string, roomId: string) => unknown;
const realSave = photos.savePendingPhoto as SaveFn | undefined;

/**
 * 拍好的本機照片 → 照片參照（進 outbox、背景上傳）。
 * 資料層還沒接上時直接回傳 file:// 網址（這台裝置看得到，用來開發）。
 */
export async function savePendingPhoto(localUri: string, roomId: string): Promise<string> {
  if (!realSave) return localUri;
  const got = (await realSave(localUri, roomId)) as unknown;
  if (typeof got === "string") return got;
  if (got && typeof got === "object") {
    const o = got as Record<string, unknown>;
    for (const k of ["ref", "photo", "photoRef", "id"]) if (typeof o[k] === "string") return o[k] as string;
  }
  return localUri;
}

const realDiscard = photos.discardPendingPhoto as ((ref: string | null | undefined) => void) | undefined;
/** 存進 outbox 的照片最後沒用到（動作失敗）：刪掉本機檔 */
export function discardPendingPhoto(ref: string | null | undefined) {
  realDiscard?.(ref);
}

type PhotoHookResult = string | { uri: string; cacheKey?: string } | null | undefined;
const photoHook = (photos.usePhotoUri ?? photos.usePhotoSource) as ((ref: string | null | undefined) => PhotoHookResult) | undefined;

export interface PhotoSource {
  uri: string;
  cacheKey: string;
}

const isLocal = (ref: string) => ref.startsWith("file:") || ref.startsWith("content:") || ref.startsWith("data:") || ref.startsWith("http");

/** 照片參照 → expo-image source（還在拿網址時 null） */
export function usePhoto(ref: string | null | undefined): PhotoSource | null {
  const got = photoHook ? photoHook(ref) : null;
  if (!ref) return null;
  if (!got) return isLocal(ref) ? { uri: ref, cacheKey: ref.slice(0, 200) } : null;
  if (typeof got === "string") return { uri: got, cacheKey: ref.startsWith("sb:") ? ref : got.slice(0, 200) };
  return { uri: got.uri, cacheKey: got.cacheKey ?? ref };
}
