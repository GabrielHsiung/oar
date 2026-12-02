"use client";

import { Check, PartyPopper } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { onCelebrate, type CelebrationSize } from "@/lib/celebrate";
import { cn } from "@/lib/cn";

/**
 * 完成時的小煙火。監聽 lib/celebrate.ts 的 celebrate()：
 * - small：畫面中上方噴出約 48 片彩色紙片／小星星，1.2 秒落下淡出；有 message 時上方出現短訊息膠囊
 * - big：左右兩側更多紙片、持續 2 秒，中間出現大訊息
 * - 減少動態效果：只顯示訊息膠囊＋一個勾勾
 * 用一張全螢幕 pointer-events:none 的 canvas；粒子都落完就停止 requestAnimationFrame。
 * 放在 popover（top layer）裡，Sheet 打開時觸發也看得到。
 */

const TOKENS = [
  "var(--color-sea-400)",
  "var(--color-sea-500)",
  "var(--color-leaf-500)",
  "var(--color-leaf-300)",
  "var(--color-sun-400)",
  "var(--color-coral-400)",
];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  flip: number;
  size: number;
  color: string;
  shape: 0 | 1 | 2; // 紙片、圓點、小星星
  age: number;
  life: number;
  delay: number;
}

interface Msg {
  id: number;
  size: CelebrationSize;
  text: string;
  reduced: boolean;
  leaving: boolean;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** 把 token 變數換成 canvas 能用的顏色 */
function resolveColors(): string[] {
  const probe = document.createElement("span");
  document.body.appendChild(probe);
  const out = TOKENS.map((t) => {
    probe.style.color = t;
    return getComputedStyle(probe).color;
  });
  probe.remove();
  return out;
}

export function CelebrationLayer() {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [msg, setMsg] = useState<Msg | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const ctx = canvas.getContext("2d");
    const canPopover = typeof host.showPopover === "function";
    let colors: string[] | null = null;
    let particles: Particle[] = [];
    let raf = 0;
    let last = 0;
    let W = 0;
    let H = 0;
    let msgUntil = 0;
    const timers: number[] = [];

    const show = () => {
      if (canPopover && !host.matches(":popover-open")) {
        try {
          host.showPopover();
        } catch {
          /* 已開啟或不支援 */
        }
      }
    };
    const hideIfIdle = () => {
      if (particles.length || performance.now() < msgUntil) return;
      if (canPopover && host.matches(":popover-open")) {
        try {
          host.hidePopover();
        } catch {
          /* ignore */
        }
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const make = (x: number, y: number, angle: number, speed: number, life: number, delay = 0): Particle => {
      const r = Math.random();
      return {
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rot: rand(0, Math.PI * 2),
        vr: rand(-10, 10),
        flip: rand(6, 14),
        size: rand(5, 9),
        color: colors![Math.floor(Math.random() * colors!.length)],
        shape: r < 0.62 ? 0 : r < 0.8 ? 1 : 2,
        age: 0,
        life: life * rand(0.8, 1),
        delay,
      };
    };

    const spawn = (size: CelebrationSize) => {
      const deg = Math.PI / 180;
      if (size === "small") {
        const n = W < 480 ? 44 : 56;
        for (let i = 0; i < n; i++) {
          particles.push(make(W / 2 + rand(-12, 12), H * 0.24, -90 * deg + rand(-62, 62) * deg, rand(240, 520), 1.2));
        }
        return;
      }
      // big：兩側往中間噴兩波＋上方一團
      const perSide = W < 480 ? 46 : 64;
      for (const wave of [0, 0.32]) {
        for (let i = 0; i < perSide / 2; i++) {
          particles.push(make(-6, H * 0.78, -62 * deg + rand(-14, 14) * deg, rand(720, 1080), 2, wave));
          particles.push(make(W + 6, H * 0.78, -118 * deg + rand(-14, 14) * deg, rand(720, 1080), 2, wave));
        }
      }
      for (let i = 0; i < 30; i++) {
        particles.push(make(W / 2, H * 0.3, rand(0, 360) * deg, rand(160, 420), 1.8, 0.15));
      }
    };

    const star = (s: number) => {
      if (!ctx) return;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.quadraticCurveTo(s * 0.18, -s * 0.18, s, 0);
      ctx.quadraticCurveTo(s * 0.18, s * 0.18, 0, s);
      ctx.quadraticCurveTo(-s * 0.18, s * 0.18, -s, 0);
      ctx.quadraticCurveTo(-s * 0.18, -s * 0.18, 0, -s);
      ctx.fill();
    };

    const frame = (now: number) => {
      if (!ctx) return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      ctx.clearRect(0, 0, W, H);
      const drag = Math.exp(-2.4 * dt);
      particles = particles.filter((p) => {
        if (p.delay > 0) {
          p.delay -= dt;
          return true;
        }
        p.age += dt;
        if (p.age >= p.life) return false;
        p.vx *= drag;
        p.vy = p.vy * drag + 820 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        const t = p.age / p.life;
        const alpha = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (p.shape === 0) {
          ctx.scale(1, Math.cos(p.age * p.flip));
          ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
        } else if (p.shape === 1) {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.38, 0, Math.PI * 2);
          ctx.fill();
        } else {
          star(p.size * 0.75);
        }
        ctx.restore();
        return true;
      });
      if (particles.length) {
        raf = requestAnimationFrame(frame);
      } else {
        raf = 0;
        ctx.clearRect(0, 0, W, H);
        hideIfIdle();
      }
    };

    const off = onCelebrate(({ size, message }) => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      try {
        navigator.vibrate?.(size === "big" ? [30, 40, 30] : 20);
      } catch {
        /* 不支援就算了 */
      }

      const text = message ?? (size === "big" ? "一起抵達了！" : reduced ? "完成了！" : "");
      const hold = size === "big" ? 2400 : 1600;
      msgUntil = performance.now() + hold + 200;
      show();
      if (text) {
        const id = Date.now() + Math.random();
        setMsg({ id, size, text, reduced, leaving: false });
        timers.push(window.setTimeout(() => setMsg((m) => (m && m.id === id ? { ...m, leaving: true } : m)), hold));
        timers.push(
          window.setTimeout(() => {
            setMsg((m) => (m && m.id === id ? null : m));
            hideIfIdle();
          }, hold + 240),
        );
      } else {
        timers.push(window.setTimeout(hideIfIdle, hold + 260));
      }

      if (reduced || !ctx) return;
      colors ??= resolveColors();
      resize();
      spawn(size);
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    });

    window.addEventListener("resize", resize);
    return () => {
      off();
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(raf);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  return (
    <div
      ref={hostRef}
      popover="manual"
      aria-hidden={msg ? undefined : true}
      className="pointer-events-none fixed inset-0 z-[70] m-0 h-full max-h-none w-full max-w-none overflow-hidden border-0 bg-transparent p-0"
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <div aria-live="polite" className="absolute inset-0">
        {msg && msg.size === "small" && (
          <div className="absolute inset-x-0 flex justify-center px-4" style={{ top: "max(4.5rem, calc(env(safe-area-inset-top) + 4rem))" }}>
            <span
              key={msg.id}
              className={cn(
                "inline-flex items-center gap-2 rounded-full bg-white py-2 pr-4 pl-2 text-[15px] font-bold text-ink-900 shadow-[var(--shadow-float)]",
                msg.leaving ? "toast-out" : "toast-in",
              )}
            >
              <span className="check-pop inline-flex h-7 w-7 items-center justify-center rounded-full bg-leaf-500 text-white" aria-hidden>
                <Check size={16} strokeWidth={3} />
              </span>
              {msg.text}
            </span>
          </div>
        )}
        {msg && msg.size === "big" && (
          <div className="absolute inset-0 flex items-center justify-center px-8">
            <div
              key={msg.id}
              className={cn(
                "flex max-w-xs flex-col items-center rounded-3xl bg-white px-8 py-6 text-center shadow-[var(--shadow-float)]",
                msg.leaving ? "toast-out" : "toast-in",
              )}
            >
              <span
                className="check-pop inline-flex h-16 w-16 items-center justify-center rounded-[1.4rem] bg-sun-400 text-white"
                aria-hidden
              >
                {msg.reduced ? <Check size={32} strokeWidth={3} /> : <PartyPopper size={30} />}
              </span>
              <p className="mt-3 text-[22px] leading-snug font-bold text-ink-900">{msg.text}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
