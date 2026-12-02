"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePrototype } from "@/lib/store/prototype-store";
import type { PublicRoom } from "@/lib/types";

/**
 * 公開房間清單：掛載時抓一次；我的申請或我的成員身分改變時（例如示範模式 4 秒後自動核可）再抓一次。
 * enabled=false 時不抓（例如 /rooms 沒有待審核申請時）。
 */
export function usePublicRooms(enabled = true) {
  const { state, actions } = usePrototype();
  const [rooms, setRooms] = useState<PublicRoom[] | null>(null);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);

  const me = state.currentUserId;
  const reqKey = state.joinRequests
    .filter((j) => j.userId === me)
    .map((j) => `${j.id}:${j.roomId}:${j.status}`)
    .sort()
    .join(",");
  const memberKey = state.members
    .filter((m) => m.userId === me)
    .map((m) => m.roomId)
    .sort()
    .join(",");

  const refresh = useCallback(async () => {
    const n = ++seq.current;
    setLoading(true);
    try {
      const list = await actions.fetchPublicRooms();
      if (n === seq.current) setRooms(list);
    } finally {
      if (n === seq.current) setLoading(false);
    }
  }, [actions]);

  useEffect(() => {
    if (!enabled) return;
    void refresh();
  }, [enabled, refresh, reqKey, memberKey, me]);

  return { rooms, loading, refresh };
}
