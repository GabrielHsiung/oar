/**
 * 公開房間清單（actions.fetchPublicRooms → RPC list_public_rooms）：
 * - 掛載時抓一次；我的申請或成員身分變了（房主核可、我取消申請）再抓一次。
 * - rooms：null＝第一次還在抓（骨架）；離線時直接回 []，畫面用 sync.online 分辨「沒有」和「沒網路」。
 * - 申請中 → 已加入：onApproved(room)（小慶祝）；申請中 → 沒通過：onRejected(room)。
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { PublicRoom } from "@paipai/core/types";
import { useActions, useData } from "@/data/store";
import { exploreStatus, type ExploreStatus } from "./meta";

export function usePublicRooms(opts: { onApproved?: (r: PublicRoom) => void; onRejected?: (r: PublicRoom) => void } = {}) {
  const actions = useActions();
  const online = useData((s) => s.sync.online);
  // 我的申請／成員身分的簽名（變了才重抓）
  const key = useData((s) => {
    const st = s.state;
    if (!st) return "";
    const me = st.currentUserId;
    const req = st.joinRequests
      .filter((j) => j.userId === me)
      .map((j) => `${j.roomId}:${j.status}`)
      .sort()
      .join(",");
    const mem = st.members
      .filter((m) => m.userId === me)
      .map((m) => m.roomId)
      .sort()
      .join(",");
    return `${me}|${req}|${mem}`;
  });
  const [rooms, setRooms] = useState<PublicRoom[] | null>(null);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);
  const prev = useRef<Map<string, ExploreStatus> | null>(null);
  const cbs = useRef(opts);
  cbs.current = opts;

  const refresh = useCallback(async () => {
    const n = ++seq.current;
    setLoading(true);
    try {
      const list = await actions.fetchPublicRooms();
      if (n !== seq.current) return;
      const next = new Map(list.map((r) => [r.id, exploreStatus(r)]));
      if (prev.current) {
        for (const r of list) {
          const before = prev.current.get(r.id);
          const now = next.get(r.id);
          if (before === "pending" && now === "member") cbs.current.onApproved?.(r);
          else if (before === "pending" && now === "rejected") cbs.current.onRejected?.(r);
        }
      }
      prev.current = next;
      setRooms(list);
    } finally {
      if (n === seq.current) setLoading(false);
    }
  }, [actions]);

  useEffect(() => {
    void refresh();
  }, [refresh, key, online]);

  return { rooms, loading, refresh, online };
}
