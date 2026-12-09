"use client";

import { PlusSheet } from "./PlusSheet";
import { usePlan } from "./usePlan";

/** 錯誤訊息是不是「同時參加的旅程數到上限」（伺服器或 actions 回來的） */
export const isRoomLimitError = (msg: string | undefined) => !!msg && /同時參加\s*\d+\s*個進行中的旅程/.test(msg);

/** 同時參加的進行中旅程到上限：建立／加入／申請前先跳這個 */
export function RoomLimitSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { rooms } = usePlan();
  return (
    <PlusSheet open={open} onClose={onClose} title="同時進行的旅程滿了" alt={{ label: "看看我的旅程", href: "/rooms" }}>
      免費版可以同時參加 {rooms.max} 個進行中的旅程，你現在有 {rooms.used} 個。結束、退出一個，或升級 Plus。
    </PlusSheet>
  );
}
