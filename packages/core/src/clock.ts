/**
 * 伺服器時鐘偏差估計（server − device，毫秒）：用每個 HTTP 回應的 `Date` 標頭。
 *
 * Date 只到秒，所以一筆樣本只告訴我們一個區間：
 *   server 在 [t0, t1] 之間某刻是 [D, D + 1000) → offset ∈ [D − t1, D + 1000 − t0]
 * 把最近幾筆樣本的區間取交集（每多一筆就更窄），取中點；交集變空（裝置改了時間、
 * 換了網路）就只用最新一筆重來。往返太久（> 5 秒）的樣本不用。
 * 對外的值只在變動超過 100ms 時更新（避免畫面一直重算）。
 */
export interface ClockSample {
  lo: number;
  hi: number;
}

export class ClockEstimator {
  private samples: ClockSample[] = [];
  private value: number | null = null;
  private readonly listeners = new Set<(offsetMs: number) => void>();

  constructor(
    private readonly window = 12,
    private readonly maxRttMs = 5000,
  ) {}

  /** t0／t1：送出／收到時的裝置時間；serverDateMs：Date 標頭（Date.parse） */
  sample(t0: number, t1: number, serverDateMs: number) {
    if (!Number.isFinite(serverDateMs) || !(t1 >= t0) || t1 - t0 > this.maxRttMs) return;
    const s = { lo: serverDateMs - t1, hi: serverDateMs + 1000 - t0 };
    this.samples.push(s);
    if (this.samples.length > this.window) this.samples.shift();
    let lo = -Infinity;
    let hi = Infinity;
    for (const x of this.samples) {
      lo = Math.max(lo, x.lo);
      hi = Math.min(hi, x.hi);
    }
    if (lo > hi) {
      this.samples = [s];
      lo = s.lo;
      hi = s.hi;
    }
    const next = Math.round((lo + hi) / 2);
    if (this.value === null || Math.abs(next - this.value) >= 100) {
      this.value = next;
      for (const l of this.listeners) l(next);
    }
  }

  /** null＝還沒有樣本 */
  get offsetMs(): number | null {
    return this.value;
  }

  subscribe(fn: (offsetMs: number) => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
}
