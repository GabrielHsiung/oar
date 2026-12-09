import { ClockEstimator } from "@paipai/core/clock";

/**
 * 伺服器時鐘偏差（server − device）：supabase client 的每個 HTTP 回應都餵一筆 Date 標頭
 * （src/lib/supabase.ts 的 timedFetch）。資料層把結果放進 sync.clockOffsetMs。
 */
export const serverClock = new ClockEstimator();

/** 包一層 fetch：記錄送出／收到時間與回應的 Date 標頭 */
export const timedFetch: typeof fetch = async (input, init) => {
  const t0 = Date.now();
  const res = await fetch(input, init);
  const t1 = Date.now();
  try {
    const d = res.headers.get("date");
    if (d) serverClock.sample(t0, t1, Date.parse(d));
  } catch {
    /* 沒有標頭就算了 */
  }
  return res;
};
