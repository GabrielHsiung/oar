"use client";

import { useEffect, useMemo, useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { getProfile, snapFeed } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ID, PostKind } from "@/lib/types";
import { PostCard } from "./PostCard";

export interface PostRef {
  roomId: ID;
  kind: PostKind;
  id: ID;
}

/**
 * 把一張照片貼文放大在底部面板裡（含表情回應、回覆、自己的可刪除）。
 * 房間首頁的照片轉盤、聊天裡的互動泡泡都用這個。
 * 依 id 即時找貼文：被刪掉時自動關閉。
 */
export function PostSheet({ target, onClose }: { target: PostRef | null; onClose: () => void }) {
  const { state } = usePrototype();
  const post = useMemo(
    () => (target ? snapFeed(state, target.roomId).find((p) => p.kind === target.kind && p.id === target.id) ?? null : null),
    [state, target],
  );
  const gone = !!target && !post;
  useEffect(() => {
    if (gone) onClose();
  }, [gone, onClose]);

  // 關閉動畫播放時，內容維持最後一張（不要先變空白）
  const [kept, setKept] = useState(post);
  if (post && post !== kept) setKept(post);
  const shown = post ?? kept;

  const author = shown ? getProfile(state, shown.userId) : null;
  const mine = shown?.userId === state.currentUserId;
  return (
    <Sheet open={!!post} onClose={onClose} title={shown ? (mine ? "我的照片" : `${author?.displayName ?? "成員"} 的照片`) : "照片"}>
      {shown && <PostCard post={shown} showRoom={false} />}
    </Sheet>
  );
}
