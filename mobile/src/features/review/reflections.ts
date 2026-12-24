/**
 * 旅程的「最後感想」（M4）：public.journey_reflections（每人每段旅程一則，可以再改）。
 *
 * - 讀：同房間的人都看得到（RLS）；寫：RPC save_journey_reflection(p_room, p_content, p_photo, p_mood)。
 * - 照片：先存成 pending:（lib/photos），馬上上傳拿到 sb:<房間>/<自己>/… 再存（伺服器只收自己在這房間的照片）。
 * - 快取：每個房間的清單存在主 MMKV（登出清掉）；畫面先顯示快取，讀到伺服器的再換。
 * - 示範模式：存在 MMKV，第一次會有兩位夥伴寫好的感想（「21 天運動同行」）。
 * 這個功能需要網路（存不了會說），不走離線佇列：一段旅程只寫一次，失敗了當場重試比較清楚。
 */
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { DEMO, DEMO_USER_ID } from "@/data/demo-flag";
import { localizeError, tr } from "@/i18n";
import { photoUploader, savePendingPhoto } from "@/lib/photos";
import { readJSON, writeJSON } from "@/lib/storage";
import { supabase } from "@/lib/supabase";

export interface Reflection {
  id: string;
  roomId: string;
  userId: string;
  content: string;
  photo: string | null;
  mood: string | null;
  createdAt: string;
  updatedAt: string;
}

export const MOODS = ["🥹", "💪", "🙏", "😌", "🔥", "🌱"] as const;

const KEY = (roomId: string) => `reflections:${roomId}`;
const DEMO_KEY = "demo:reflections";

interface Row {
  id: string;
  room_id: string;
  user_id: string;
  content: string;
  photo: string | null;
  mood: string | null;
  created_at: string;
  updated_at: string;
}
const fromRow = (r: Row): Reflection => ({
  id: r.id,
  roomId: r.room_id,
  userId: r.user_id,
  content: r.content,
  photo: r.photo,
  mood: r.mood,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

/* ───────── 示範資料 ───────── */

function demoAll(): Reflection[] {
  const saved = readJSON<Reflection[]>(DEMO_KEY);
  if (saved) return saved;
  const at = new Date(Date.now() - 5 * 86400_000).toISOString();
  const seed: Reflection[] = [
    { id: "rf-mei", roomId: "room-run", userId: "u-mei", content: tr("review.demoMei"), photo: null, mood: "💪", createdAt: at, updatedAt: at },
    { id: "rf-ming", roomId: "room-run", userId: "u-ming", content: tr("review.demoMing"), photo: null, mood: "🌱", createdAt: at, updatedAt: at },
  ];
  writeJSON(DEMO_KEY, seed);
  return seed;
}

/* ───────── store ───────── */

const lists = new Map<string, Reflection[] | null>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

function setList(roomId: string, list: Reflection[]) {
  lists.set(roomId, list);
  if (!DEMO) writeJSON(KEY(roomId), list);
  emit();
}

function get(roomId: string): Reflection[] | null {
  if (!lists.has(roomId)) {
    const cached = DEMO ? demoAll().filter((r) => r.roomId === roomId) : readJSON<Reflection[]>(KEY(roomId));
    lists.set(roomId, cached ?? null);
  }
  return lists.get(roomId) ?? null;
}

export async function loadReflections(roomId: string): Promise<void> {
  if (DEMO) {
    setList(roomId, demoAll().filter((r) => r.roomId === roomId));
    return;
  }
  const { data, error } = await supabase
    .from("journey_reflections")
    .select("id, room_id, user_id, content, photo, mood, created_at, updated_at")
    .eq("room_id", roomId)
    .order("created_at", { ascending: true });
  if (error) {
    if (get(roomId) === null) setList(roomId, []);
    return;
  }
  setList(roomId, ((data ?? []) as Row[]).map(fromRow));
}

/** null＝還在讀 */
export function useReflections(roomId: string): { list: Reflection[] | null; reload: () => Promise<void> } {
  useEffect(() => {
    void loadReflections(roomId);
  }, [roomId]);
  const list = useSyncExternalStore(subscribe, () => get(roomId));
  const reload = useCallback(() => loadReflections(roomId), [roomId]);
  return { list, reload };
}

/**
 * 存我的最後感想。photo：本機檔（file://，剛選的）、已經上傳的參照（sb:／demo:）、或 null。
 * 回傳 null＝成功；否則是給人看的錯誤訊息。
 */
export async function saveReflection(roomId: string, input: { content: string; photo: string | null; mood: string | null; userId: string }): Promise<string | null> {
  const content = input.content.trim().slice(0, 2000);
  if (!content && !input.photo) return tr("review.writeSomething");
  const now = new Date().toISOString();
  if (DEMO) {
    const all = demoAll();
    const photo = input.photo ? await savePendingPhoto(input.photo, roomId).catch(() => input.photo) : null;
    const prev = all.find((r) => r.roomId === roomId && r.userId === DEMO_USER_ID);
    const mine: Reflection = { id: prev?.id ?? `rf-${Date.now()}`, roomId, userId: DEMO_USER_ID, content, photo, mood: input.mood, createdAt: prev?.createdAt ?? now, updatedAt: now };
    const next = [...all.filter((r) => r !== prev), mine];
    writeJSON(DEMO_KEY, next);
    setList(roomId, next.filter((r) => r.roomId === roomId));
    return null;
  }
  let photo: string | null = input.photo;
  try {
    if (photo && /^(file|content):/.test(photo)) {
      const ref = await savePendingPhoto(photo, roomId);
      photo = await photoUploader.upload(ref);
      if (!photo) return tr("review.photoUploadFailed");
    }
  } catch {
    return tr("review.photoUploadFailed");
  }
  const { data, error } = await supabase.rpc("save_journey_reflection", { p_room: roomId, p_content: content, p_photo: photo, p_mood: input.mood });
  if (error) return localizeError(error.message) ?? tr("review.couldntSave");
  const saved = fromRow(data as Row);
  const list = get(roomId) ?? [];
  setList(roomId, [...list.filter((r) => r.userId !== input.userId), saved]);
  return null;
}
