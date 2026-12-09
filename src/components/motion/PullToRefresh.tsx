"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Mascot } from "@/components/brand/Mascot";
import { haptics } from "@/lib/haptics";
import { usePrototype } from "@/lib/store/prototype-store";

/**
 * 下拉更新（像 iOS）：在頁面最上面往下拉 → 內容跟著手指往下（越拉越緊的橡皮筋阻力），
 * 上方冒出小海豹；拉過門檻「喀」一下，放開就真的重新讀資料（usePrototype().refresh），
 * 讀完內容平滑收回。
 *
 * 設計重點：
 * - 全部是 passive 觸控監聽、不 preventDefault：不會拖慢一般捲動（html 已設 overscroll-behavior: none，
 *   在最上面往下拉本來就不會捲，也不會觸發瀏覽器自己的下拉重新整理）。
 * - 拉動中只改 transform（不讀版面、不重畫 React），放開才更新狀態。
 * - 先判斷方向：橫向滑（任務轉盤、房間泡泡、照片橫滑）不會被搶走。
 * - 相機方框、輸入框、對話框、全螢幕動態裡都不啟動（加 data-no-ptr 可排除任何區塊）。
 * - 只在下列頁面啟用；聊天（往上捲看舊訊息）不用。
 */
const ENABLED = [
  /^\/snap\/?$/,
  /^\/rooms\/?$/,
  /^\/explore\/?$/,
  /^\/r\/[^/]+\/?$/,
  /^\/r\/[^/]+\/(journal|progress|tasks)\/?$/,
];

/** 拉多少（處理後的位移）算數 */
const THRESHOLD = 72;
/** 更新中內容停在哪 */
const HOLD = 60;
/** 橡皮筋上限 */
const MAX = 150;
/** 指示器（白色圓）大小 */
const SIZE = 44;

/** 手指移動 → 畫面位移：一開始跟手，越拉越緊，不會超過 MAX */
const resist = (dy: number) => MAX * (1 - Math.exp(-dy / (MAX * 1.25)));

type Phase = "idle" | "pulling" | "armed" | "refreshing";

function scrolledAncestor(el: Element | null): boolean {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    if (n.scrollTop > 0) {
      const oy = getComputedStyle(n).overflowY;
      if (oy === "auto" || oy === "scroll") return true;
    }
  }
  return false;
}

export function PullToRefresh() {
  const pathname = usePathname();
  const { refresh } = usePrototype();
  const enabled = !!pathname && ENABLED.some((r) => r.test(pathname));
  const [phase, setPhase] = useState<Phase>("idle");
  const indicator = useRef<HTMLDivElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    if (!enabled) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let tracking = false;
    let decided = false;
    let pulling = false;
    let armed = false;
    let busy = false;
    let sx = 0;
    let sy = 0;
    let dist = 0;
    let mains: HTMLElement[] = [];

    const ind = () => indicator.current;
    const circumference = 2 * Math.PI * 19;

    /** 把位移畫到內容與指示器上（只寫 transform／opacity） */
    const paint = (d: number) => {
      const p = Math.min(1, d / THRESHOLD);
      const shift = reduced ? 0 : d;
      for (const m of mains) m.style.transform = shift ? `translateY(${shift}px)` : "";
      const el = ind();
      if (el) {
        el.style.transform = `translate3d(-50%, ${d - SIZE - 8}px, 0) scale(${0.6 + 0.4 * p})`;
        el.style.opacity = String(Math.min(1, d / 36));
      }
      if (ring.current) ring.current.style.strokeDashoffset = String(circumference * (1 - p * 0.92));
    };

    const setSettling = (on: boolean) => {
      for (const m of mains) m.classList.toggle("ptr-settle", on);
      ind()?.classList.toggle("ptr-settle", on);
    };

    const clear = () => {
      for (const m of mains) {
        m.style.transform = "";
        m.classList.remove("ptr-settle");
      }
      const el = ind();
      if (el) {
        el.classList.remove("ptr-settle");
        el.style.opacity = "0";
      }
      mains = [];
      delete document.documentElement.dataset.ptr;
    };

    /** 用 iOS 曲線滑到 to；到 0 時順便清掉 inline transform（不要留著影響 fixed 子元素） */
    const settleTo = (to: number, after?: () => void) => {
      setSettling(true);
      // 下一格才改值，transition 才會接上
      requestAnimationFrame(() => {
        paint(to);
        window.setTimeout(() => {
          if (to === 0) clear();
          after?.();
        }, 430);
      });
    };

    const onStart = (e: TouchEvent) => {
      tracking = false;
      if (busy || e.touches.length !== 1) return;
      if ((document.scrollingElement?.scrollTop ?? window.scrollY) > 0) return;
      const t = e.target as Element | null;
      if (!t || t.closest("input, textarea, select, [contenteditable], [data-no-ptr], dialog, [role='dialog']")) return;
      if (document.querySelector("dialog[open]") || document.body.style.overflow === "hidden") return;
      if (scrolledAncestor(t)) return;
      tracking = true;
      decided = false;
      pulling = false;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    };

    const onMove = (e: TouchEvent) => {
      if (!tracking) return;
      const dx = e.touches[0].clientX - sx;
      const dy = e.touches[0].clientY - sy;
      if (!decided) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        decided = true;
        // 往上、橫向為主、或頁面已經捲動：交給原本的手勢
        if (dy <= 0 || Math.abs(dx) > Math.abs(dy) * 0.9 || window.scrollY > 0) {
          tracking = false;
          return;
        }
        pulling = true;
        armed = false;
        mains = Array.from(document.querySelectorAll<HTMLElement>("main")).filter((m) => !m.parentElement?.closest("main"));
        setSettling(false);
        document.documentElement.dataset.ptr = "";
        setPhase("pulling");
        // 起點從「確定是往下拉」那一刻算，不會一開始就跳 8px
        sy = e.touches[0].clientY;
        return;
      }
      if (!pulling) return;
      const raw = e.touches[0].clientY - sy;
      if (raw <= 0 || window.scrollY > 0) {
        // 拉回去了：結束這次，交還給一般捲動
        pulling = false;
        tracking = false;
        dist = 0;
        clear();
        setPhase("idle");
        return;
      }
      dist = resist(raw);
      paint(dist);
      const over = dist >= THRESHOLD;
      if (over !== armed) {
        armed = over;
        if (over) haptics.selection();
        setPhase(over ? "armed" : "pulling");
      }
    };

    const onEnd = () => {
      if (!pulling) {
        tracking = false;
        return;
      }
      pulling = false;
      tracking = false;
      if (!armed) {
        settleTo(0, () => setPhase("idle"));
        return;
      }
      busy = true;
      setPhase("refreshing");
      settleTo(HOLD);
      void refreshRef
        .current()
        .catch(() => {})
        .finally(() => {
          settleTo(0, () => {
            busy = false;
            armed = false;
            setPhase("idle");
          });
        });
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    window.addEventListener("touchcancel", onEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
      clear();
    };
  }, [enabled]);

  if (!enabled) return null;
  const refreshing = phase === "refreshing";
  return (
    <div
      ref={indicator}
      aria-hidden={!refreshing}
      role={refreshing ? "status" : undefined}
      aria-label={refreshing ? "更新中" : undefined}
      className="pointer-events-none fixed top-[env(safe-area-inset-top)] left-1/2 z-[41] flex items-center justify-center rounded-full bg-white shadow-float"
      style={{ width: SIZE, height: SIZE, opacity: 0, transform: `translate3d(-50%, ${-SIZE - 8}px, 0)` }}
    >
      <svg viewBox="0 0 44 44" className={refreshing ? "ptr-spin absolute inset-0" : "absolute inset-0"} aria-hidden>
        <circle
          ref={ring}
          cx="22"
          cy="22"
          r="19"
          fill="none"
          stroke="var(--color-sea-400)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={`${2 * Math.PI * 19}`}
          strokeDashoffset={refreshing ? 2 * Math.PI * 19 * 0.7 : 2 * Math.PI * 19}
          transform="rotate(-90 22 22)"
        />
      </svg>
      <span className={refreshing ? "ptr-bob" : undefined}>
        <Mascot mood={phase === "armed" ? "wow" : "happy"} size={32} title="" />
      </span>
    </div>
  );
}
