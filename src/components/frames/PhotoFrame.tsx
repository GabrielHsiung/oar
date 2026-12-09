"use client";

/**
 * 我的相框（拍拍 Plus）：疊在照片上的一層裝飾（不吃點擊、不擋讀者看照片的大部分）。
 * 用法：放在照片容器（relative、正方形、overflow-hidden）裡、照片後面、其他疊加資訊前面：
 *   <img … /> <PhotoFrame frame={frameOf(author)} /> <頭像膠囊 … />
 *
 * 全部用 SVG（viewBox 100×100、跟著容器縮放），大圖、小格子、限時動態都同一套比例。
 * 這是除了房間主題以外，唯一允許自訂色碼的地方：相紙、金箔、底片本來就有自己的顏色。
 */
import { useId } from "react";
import { cn } from "@/lib/cn";
import type { FrameId } from "@/lib/frames";
import "./frames.css";

const CREAM = "#fbf8f1";
const PAPER_LINE = "rgb(23 35 49 / 0.08)";

export function PhotoFrame({ frame, date, className }: { frame: FrameId | null | undefined; date?: string; className?: string }) {
  const uid = useId().replace(/:/g, "");
  if (!frame) return null;
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden
      data-frame={frame}
      className={cn("pointer-events-none absolute inset-0 h-full w-full select-none", className)}
    >
      {frame === "polaroid" && <Polaroid date={date} />}
      {frame === "film" && <Film uid={uid} />}
      {frame === "gold" && <Gold uid={uid} />}
      {frame === "sparkle" && <Sparkle uid={uid} />}
      {frame === "sticker" && <Sticker uid={uid} />}
      {frame === "stamp" && <Stamp date={date} />}
    </svg>
  );
}

/** 外框減掉內框（evenodd） */
const ring = (t: number, r: number, b: number, l: number) => `M0 0H100V100H0Z M${l} ${t}V${100 - b}H${100 - r}V${t}Z`;

/* ───────── 拍立得：米白相紙、底邊寬、手寫日期 ───────── */
function Polaroid({ date }: { date?: string }) {
  return (
    <>
      <path d={ring(5, 5, 17, 5)} fill={CREAM} fillRule="evenodd" />
      {/* 相紙和照片交界的細陰影 */}
      <rect x="5" y="5" width="90" height="78" fill="none" stroke={PAPER_LINE} strokeWidth="0.6" />
      {date && (
        <text
          x="93"
          y="94.5"
          textAnchor="end"
          fontSize="5.4"
          fill="#5b6675"
          style={{ fontFamily: '"Bradley Hand", "Segoe Print", "Comic Sans MS", "Kaiti TC", cursive', fontStyle: "italic" }}
        >
          {date}
        </text>
      )}
      <text x="7" y="94.5" fontSize="5" fill="#e78a9b">
        ♡
      </text>
    </>
  );
}

/* ───────── 底片：黑色片框、上下齒孔、片邊字 ───────── */
function Film({ uid }: { uid: string }) {
  const holes = Array.from({ length: 11 }, (_, i) => 3 + i * 9.4);
  return (
    <>
      <defs>
        <linearGradient id={`fm-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1c1a19" />
          <stop offset="1" stopColor="#0d0c0c" />
        </linearGradient>
      </defs>
      <path d={ring(11, 3, 11, 3)} fill={`url(#fm-${uid})`} fillRule="evenodd" />
      {holes.map((x) => (
        <g key={x} fill="#f4efe6" opacity="0.9">
          <rect x={x} y="2.4" width="4" height="4.6" rx="0.9" />
          <rect x={x} y="93" width="4" height="4.6" rx="0.9" />
        </g>
      ))}
      <text x="4" y="10.2" fontSize="2.6" fill="#f0a23c" letterSpacing="0.4" style={{ fontFamily: "ui-monospace, Menlo, monospace" }}>
        PAIPAI 400
      </text>
      <text x="96" y="10.2" textAnchor="end" fontSize="2.6" fill="#f0a23c" style={{ fontFamily: "ui-monospace, Menlo, monospace" }}>
        ▸ 12A
      </text>
      <rect x="3" y="11" width="94" height="78" fill="none" stroke="rgb(0 0 0 / 0.35)" strokeWidth="0.5" />
    </>
  );
}

/* ───────── 金箔：細金邊＋內線＋四角小花飾 ───────── */
function Gold({ uid }: { uid: string }) {
  const g = `url(#gd-${uid})`;
  const corner = (
    <g fill="none" stroke={g} strokeWidth="0.7" strokeLinecap="round">
      <path d="M6.2 15 V6.2 H15" />
      <path d="M8.4 11.5 Q8.4 8.4 11.5 8.4" />
      <circle cx="8.4" cy="8.4" r="0.9" fill={g} stroke="none" />
    </g>
  );
  return (
    <>
      <defs>
        <linearGradient id={`gd-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a97b23" />
          <stop offset="0.22" stopColor="#f3dc7c" />
          <stop offset="0.45" stopColor="#c4912c" />
          <stop offset="0.7" stopColor="#fff1b0" />
          <stop offset="1" stopColor="#9c6f1e" />
        </linearGradient>
      </defs>
      <path d={ring(3.2, 3.2, 3.2, 3.2)} fill={g} fillRule="evenodd" />
      <rect x="4.6" y="4.6" width="90.8" height="90.8" fill="none" stroke={g} strokeWidth="0.35" />
      {corner}
      <g transform="translate(100 0) scale(-1 1)">{corner}</g>
      <g transform="translate(0 100) scale(1 -1)">{corner}</g>
      <g transform="translate(100 100) scale(-1 -1)">{corner}</g>
    </>
  );
}

/* ───────── 星光閃閃：柔光暈＋幾顆會眨眼的星星 ───────── */
const STAR = "M0 -1 C0.12 -0.18 0.18 -0.12 1 0 C0.18 0.12 0.12 0.18 0 1 C-0.12 0.18 -0.18 0.12 -1 0 C-0.18 -0.12 -0.12 -0.18 0 -1Z";
const STARS: { x: number; y: number; r: number; delay: number }[] = [
  { x: 11, y: 12, r: 5.2, delay: 0 },
  { x: 19, y: 7, r: 2.2, delay: 1.1 },
  { x: 89, y: 10, r: 3.4, delay: 0.6 },
  { x: 90, y: 86, r: 6, delay: 1.6 },
  { x: 81, y: 93, r: 2.4, delay: 0.3 },
  { x: 8, y: 89, r: 3, delay: 2.1 },
];
function Sparkle({ uid }: { uid: string }) {
  return (
    <>
      <defs>
        <radialGradient id={`sp-${uid}`} cx="0.5" cy="0.5" r="0.72">
          <stop offset="0.62" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.55" />
        </radialGradient>
        <filter id={`spg-${uid}`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="0.8" />
        </filter>
      </defs>
      <rect width="100" height="100" fill={`url(#sp-${uid})`} />
      <rect x="1.6" y="1.6" width="96.8" height="96.8" rx="5" fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="1.2" filter={`url(#spg-${uid})`} />
      {STARS.map((s, i) => (
        <g key={i} transform={`translate(${s.x} ${s.y}) scale(${s.r})`}>
          <path d={STAR} fill="#fff6cc" opacity="0.6" filter={`url(#spg-${uid})`} transform="scale(1.4)" />
          <path d={STAR} fill="#fff" className="pf-star" style={{ animationDelay: `${s.delay}s` }} />
        </g>
      ))}
    </>
  );
}

/* ───────── 貼紙邊：白色圓角貼紙邊＋兩段紙膠帶 ───────── */
function Sticker({ uid }: { uid: string }) {
  return (
    <>
      <defs>
        <pattern id={`tp-${uid}`} width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="1.2" height="2.4" fill="#fff" opacity="0.35" />
        </pattern>
      </defs>
      <path d="M0 0H100V100H0Z M5 9 Q5 5 9 5 H91 Q95 5 95 9 V91 Q95 95 91 95 H9 Q5 95 5 91Z" fill="#fff" fillRule="evenodd" />
      <path d="M5 9 Q5 5 9 5 H91 Q95 5 95 9 V91 Q95 95 91 95 H9 Q5 95 5 91Z" fill="none" stroke={PAPER_LINE} strokeWidth="0.5" />
      <g transform="rotate(-38 12 9)">
        <rect x="-2" y="5.5" width="28" height="8" fill="#84cbff" opacity="0.78" />
        <rect x="-2" y="5.5" width="28" height="8" fill={`url(#tp-${uid})`} />
      </g>
      <g transform="rotate(-38 88 92)">
        <rect x="74" y="88" width="28" height="8" fill="#ffd23f" opacity="0.78" />
        <rect x="74" y="88" width="28" height="8" fill={`url(#tp-${uid})`} />
      </g>
    </>
  );
}

/* ───────── 復古郵票：齒孔邊、紅色細框、小郵戳 ───────── */
function Stamp({ date }: { date?: string }) {
  const n = 16;
  const dots = Array.from({ length: n + 1 }, (_, i) => (i * 100) / n);
  return (
    <>
      <path d={ring(7, 7, 7, 7)} fill="#f7f0e1" fillRule="evenodd" />
      {/* 齒孔：外緣一圈半圓缺口 */}
      <g fill="#fff">
        {dots.map((p) => (
          <g key={p}>
            <circle cx={p} cy="0" r="1.9" />
            <circle cx={p} cy="100" r="1.9" />
            <circle cx="0" cy={p} r="1.9" />
            <circle cx="100" cy={p} r="1.9" />
          </g>
        ))}
      </g>
      <rect x="4.6" y="4.6" width="90.8" height="90.8" fill="none" stroke="#c2372b" strokeOpacity="0.7" strokeWidth="0.45" />
      <rect x="7" y="7" width="86" height="86" fill="none" stroke="rgb(23 35 49 / 0.18)" strokeWidth="0.4" />
      {/* 郵戳：右上角、半透明墨色 */}
      <g opacity="0.55" fill="none" stroke="#394657" strokeWidth="0.55" transform="rotate(-12 80 20)">
        <circle cx="80" cy="20" r="9" />
        <circle cx="80" cy="20" r="6.6" strokeWidth="0.35" />
        <path d="M60 15 q3 -1.6 6 0 t6 0 M60 19 q3 -1.6 6 0 t6 0 M60 23 q3 -1.6 6 0 t6 0" />
        <text x="80" y="18.6" textAnchor="middle" fontSize="2.6" fill="#394657" stroke="none" fontWeight="700" letterSpacing="0.3">
          PAIPAI
        </text>
        <text x="80" y="22.6" textAnchor="middle" fontSize="2.4" fill="#394657" stroke="none">
          {date ?? "拍拍郵便"}
        </text>
      </g>
    </>
  );
}
