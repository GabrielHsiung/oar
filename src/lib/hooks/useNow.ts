"use client";

import { useEffect, useState } from "react";

/** 每 intervalMs 更新一次的現在時間（計時器、相對時間用） */
export function useNow(intervalMs = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
