"use client";

import { cn } from "@/lib/cn";

/**
 * 拍拍（Paipai）的主角：會拍手的小海豹。
 * 全部是 SVG＋CSS，顏色只用主題 token。
 * mood：
 * - happy：笑眼、拍手（預設）
 * - clap：拍手動畫（慶祝、成功）
 * - wave：揮手（歡迎、空白頁）
 * - sleepy：瞇眼打瞌睡（沒有內容、休息日）
 * - wow：張大眼（新通知、驚喜）
 */
export type MascotMood = "happy" | "clap" | "wave" | "sleepy" | "wow";

export function Mascot({ mood = "happy", size = 96, className, title = "拍拍" }: { mood?: MascotMood; size?: number; className?: string; title?: string }) {
  const animate = mood === "clap" || mood === "wave";
  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      role="img"
      aria-label={title}
      className={cn("paipai overflow-visible", animate && `paipai-${mood}`, className)}
    >
      <style>{MASCOT_CSS}</style>
      {/* 影子 */}
      <ellipse cx="100" cy="184" rx="58" ry="8" fill="var(--color-sea-700)" opacity="0.12" />
      {/* 尾巴 */}
      <path d="M146 166 C164 160 178 164 184 174 C172 174 162 176 154 180 Z" fill="var(--color-sea-500)" />
      {/* 身體 */}
      <path
        d="M100 28 C146 28 168 66 168 112 C168 156 140 180 100 180 C60 180 32 156 32 112 C32 66 54 28 100 28 Z"
        fill="var(--color-sea-400)"
      />
      {/* 肚子 */}
      <path d="M100 96 C130 96 146 118 146 142 C146 166 126 178 100 178 C74 178 54 166 54 142 C54 118 70 96 100 96 Z" fill="var(--color-sea-50)" />
      {/* 頭頂光澤 */}
      <path d="M70 46 C80 38 94 35 104 36" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" opacity="0.45" />

      {/* 眼睛 */}
      <Eyes mood={mood} />
      {/* 腮紅 */}
      <ellipse cx="58" cy="98" rx="11" ry="6.5" fill="var(--color-coral-400)" opacity="0.28" />
      <ellipse cx="142" cy="98" rx="11" ry="6.5" fill="var(--color-coral-400)" opacity="0.28" />
      {/* 鼻子＋嘴 */}
      <ellipse cx="100" cy="90" rx="9" ry="6" fill="var(--color-ink-900)" />
      <ellipse cx="97" cy="88" rx="2.6" ry="1.6" fill="#fff" opacity="0.7" />
      {mood === "wow" ? (
        <ellipse cx="100" cy="106" rx="6" ry="7" fill="var(--color-ink-900)" />
      ) : mood === "sleepy" ? (
        <path d="M93 104 Q100 108 107 104" stroke="var(--color-ink-900)" strokeWidth="3" strokeLinecap="round" fill="none" />
      ) : (
        <path d="M88 99 Q94 108 100 100 Q106 108 112 99" stroke="var(--color-ink-900)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      )}
      {/* 鬍鬚點 */}
      <g fill="var(--color-ink-700)" opacity="0.45">
        <circle cx="84" cy="94" r="1.6" />
        <circle cx="80" cy="99" r="1.6" />
        <circle cx="116" cy="94" r="1.6" />
        <circle cx="120" cy="99" r="1.6" />
      </g>

      {/* 鰭（手）：拍手時在胸前合起來 */}
      {mood === "wave" ? (
        <>
          <path className="paipai-flip-l" d="M58 128 C42 132 32 146 34 156 C46 156 60 146 66 136 Z" fill="var(--color-sea-500)" />
          <path className="paipai-wave" d="M142 120 C158 106 166 90 162 80 C150 84 140 100 136 114 Z" fill="var(--color-sea-500)" />
        </>
      ) : (
        <>
          <path className="paipai-flip-l" d="M36 116 C50 108 74 114 90 132 C82 145 56 148 38 138 Z" fill="var(--color-sea-500)" />
          <path className="paipai-flip-r" d="M164 116 C150 108 126 114 110 132 C118 145 144 148 162 138 Z" fill="var(--color-sea-500)" />
        </>
      )}
      {/* 拍手的小星星（陽光黃） */}
      {(mood === "clap" || mood === "happy") && (
        <g className="paipai-spark" fill="var(--color-sun-400)">
          <path d="M100 118 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 Z" />
        </g>
      )}
      {mood === "sleepy" && (
        <g fill="var(--color-sea-600)" fontWeight="800" fontFamily="var(--font-sans)">
          <text x="150" y="50" fontSize="20">z</text>
          <text x="164" y="34" fontSize="14">z</text>
        </g>
      )}
      {mood === "wow" && (
        <g fill="var(--color-sun-400)">
          <path d="M160 36 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z" />
          <path d="M40 40 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z" />
        </g>
      )}
    </svg>
  );
}

function Eyes({ mood }: { mood: MascotMood }) {
  if (mood === "sleepy") {
    return (
      <g stroke="var(--color-ink-900)" strokeWidth="4" strokeLinecap="round" fill="none">
        <path d="M66 76 Q74 82 82 76" />
        <path d="M118 76 Q126 82 134 76" />
      </g>
    );
  }
  if (mood === "happy" || mood === "clap") {
    return (
      <g stroke="var(--color-ink-900)" strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M64 78 Q74 66 84 78" />
        <path d="M116 78 Q126 66 136 78" />
      </g>
    );
  }
  const r = mood === "wow" ? 12 : 10.5;
  return (
    <g>
      <ellipse cx="74" cy="74" rx={r} ry={r + 1.5} fill="var(--color-ink-900)" />
      <ellipse cx="126" cy="74" rx={r} ry={r + 1.5} fill="var(--color-ink-900)" />
      <circle cx="78" cy="69" r="3.8" fill="#fff" />
      <circle cx="130" cy="69" r="3.8" fill="#fff" />
      <circle cx="71" cy="79" r="1.8" fill="#fff" opacity="0.8" />
      <circle cx="123" cy="79" r="1.8" fill="#fff" opacity="0.8" />
    </g>
  );
}

const MASCOT_CSS = `
.paipai-clap .paipai-flip-l{transform-box:fill-box;transform-origin:0% 50%;animation:pp-clap-l .5s var(--ease-out-soft,ease) infinite alternate}
.paipai-clap .paipai-flip-r{transform-box:fill-box;transform-origin:100% 50%;animation:pp-clap-r .5s var(--ease-out-soft,ease) infinite alternate}
.paipai-clap .paipai-spark{transform-box:fill-box;transform-origin:50% 50%;animation:pp-spark .5s ease-out infinite alternate}
.paipai-wave .paipai-wave{transform-box:fill-box;transform-origin:10% 90%;animation:pp-wave .9s ease-in-out infinite alternate}
.paipai-clap,.paipai-wave{animation:pp-bob 1s ease-in-out infinite}
@keyframes pp-clap-l{from{transform:rotate(-14deg) translateX(-4px)}to{transform:rotate(4deg) translateX(2px)}}
@keyframes pp-clap-r{from{transform:rotate(14deg) translateX(4px)}to{transform:rotate(-4deg) translateX(-2px)}}
@keyframes pp-spark{from{transform:scale(.4);opacity:.3}to{transform:scale(1.25);opacity:1}}
@keyframes pp-wave{from{transform:rotate(-12deg)}to{transform:rotate(14deg)}}
@keyframes pp-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@media (prefers-reduced-motion: reduce){.paipai *,.paipai{animation:none!important}}
`;

/** 品牌字：小海豹＋「拍拍」 */
export function Logo({ size = 32, withText = true, className }: { size?: number; withText?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <Mascot size={size} mood="happy" />
      {withText && (
        <span className="font-black tracking-tight text-sea-600" style={{ fontSize: size * 0.62 }}>
          拍拍
        </span>
      )}
    </span>
  );
}
