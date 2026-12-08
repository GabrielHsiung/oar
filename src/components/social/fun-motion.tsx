/**
 * 小貼紙的動態（旅程拍立得牆、照片轉盤、聊天互動泡泡共用）。
 * 用 React 19 的 <style href precedence> 只會插入一次。
 * 減少動態：全部停住（不只是縮短時間，避免無限動畫閃爍）。
 */
const CSS = `
@keyframes pp-wiggle {
  0%, 100% { rotate: -8deg; }
  50% { rotate: 8deg; translate: 0 -2px; }
}
@keyframes pp-hand {
  to { rotate: 360deg; }
}
@keyframes pp-pop {
  0% { scale: 0.4; opacity: 0; }
  70% { scale: 1.12; opacity: 1; }
  100% { scale: 1; }
}
.pp-wiggle { animation: pp-wiggle 2.4s ease-in-out infinite; transform-origin: 50% 60%; }
.pp-hand { animation: pp-hand 3s linear infinite; transform-origin: 50% 50%; transform-box: fill-box; }
.pp-pop { animation: pp-pop 420ms var(--ease-bounce) backwards; }
@media (prefers-reduced-motion: reduce) {
  .pp-wiggle, .pp-hand, .pp-pop { animation: none !important; }
}
`;

export function FunMotion() {
  return (
    <style href="pp-fun-motion" precedence="default">
      {CSS}
    </style>
  );
}

/** 字串 → 穩定的 0..1（同一個 id 每次都一樣，用來決定歪斜角度、膠帶顏色） */
export function seeded(id: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}
