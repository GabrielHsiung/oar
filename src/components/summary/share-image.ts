/**
 * 旅程成果卡圖片（WORKBOOK J-3、PRD §11「可以產生可分享的成果卡片」）。
 * 用原生 Canvas 2D 畫 1080×1350 PNG，不依賴任何套件。
 * 這個檔案只吃已格式化好的 ShareCardData，不 import 任何執行期模組，方便單獨測試。
 */

export const SHARE_CARD_WIDTH = 1080;
export const SHARE_CARD_HEIGHT = 1350;

export interface ShareCardData {
  roomName: string;
  /** 「2026/11/01 – 2026/11/30」 */
  dateRange: string;
  /** 共同目標一句 */
  mission: string;
  /** 進行中的房間會在右上角標註「旅程進行中」 */
  ongoing: boolean;
  /** 船的位置 0..1 */
  boatPosition: number;
  arrived: boolean;
  /** 四個數字：夥伴、天數、完成率、心得數 */
  stats: { value: string; label: string }[];
  /** 「一起累積了 35 章」 */
  totalText: string;
  /** 「我們一起完成了這段旅程。」 */
  closing: string;
}

const FONT = '"PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif';

/** globals.css 的 token；canvas 讀不到 CSS 變數時才用括號內的備援（與 globals.css 相同） */
const TOKENS = {
  "--color-sea-50": "#f2f8fc",
  "--color-sea-100": "#e3effa",
  "--color-sea-200": "#c8e0f2",
  "--color-sea-300": "#9fc8e6",
  "--color-sea-400": "#73acd6",
  "--color-sea-500": "#4f8fc2",
  "--color-sea-600": "#3e76a5",
  "--color-sea-700": "#335f85",
  "--color-sand-50": "#fbfaf6",
  "--color-sand-300": "#ddd4c2",
  "--color-leaf-300": "#a9d8b8",
  "--color-leaf-500": "#63ad7f",
  "--color-leaf-600": "#4f9468",
  "--color-ink-900": "#2b3037",
  "--color-ink-700": "#4b525b",
  "--color-ink-500": "#7b838d",
  "--color-ink-300": "#b8bec5",
  "--color-line": "#e8e4db",
  "--color-coral-100": "#fbe7e1",
  "--color-sun-100": "#fbf1d6",
  "--color-sun-400": "#e3b54f",
  "--color-sun-700": "#8a6a1c",
} as const;
type Token = keyof typeof TOKENS;
type Palette = Record<Token, string>;

const WHITE = "#fff";

function readPalette(): Palette {
  const style = typeof document !== "undefined" ? getComputedStyle(document.documentElement) : null;
  const out = {} as Palette;
  for (const key of Object.keys(TOKENS) as Token[]) {
    const v = style?.getPropertyValue(key).trim();
    out[key] = v || TOKENS[key];
  }
  return out;
}

/* ---------- 文字：逐字量寬換行 ---------- */

/** 不可放在行首的標點 */
const NO_LINE_START = new Set("，。、！？；：）」』】》〉…—,.!?;:)]}%");
/** 不可放在行尾的標點 */
const NO_LINE_END = new Set("（「『【《〈([{");

/** 拆成換行單位：中日文一字一個；英數字詞與後面的空白黏在一起 */
function tokenize(text: string): string[] {
  return text.match(/[A-Za-z0-9@#&_\-'’.,:/%+]+\s*|\s+|[\s\S]/gu) ?? [];
}

/**
 * 逐字量寬換行。超過 maxLines 時最後一行以「…」收尾。
 * 處理：明確換行、英文單字不拆、行首避頭標點、行尾避尾標點。
 */
export function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = Infinity): string[] {
  const lines: string[] = [];
  const paragraphs = text.replace(/\r\n?/g, "\n").split("\n");

  outer: for (const para of paragraphs) {
    const tokens = tokenize(para.trim());
    let line = "";
    for (let i = 0; i < tokens.length; i++) {
      let tok = tokens[i];
      // 太長的英數字詞：退回逐字
      if (ctx.measureText(tok).width > maxWidth && tok.length > 1) {
        tokens.splice(i, 1, ...Array.from(tok));
        tok = tokens[i];
      }
      const next = line + tok;
      if (ctx.measureText(next.trimEnd()).width <= maxWidth || line === "") {
        line = next;
        continue;
      }
      // 需要換行
      if (NO_LINE_START.has(tok[0]) && line.length > 1) {
        // 把上一個字帶到下一行，避免標點在行首
        const chars = Array.from(line);
        const last = chars.pop()!;
        lines.push(chars.join("").trimEnd());
        line = last + tok;
      } else if (NO_LINE_END.has(line.trimEnd().slice(-1)) && line.length > 1) {
        const chars = Array.from(line.trimEnd());
        const last = chars.pop()!;
        lines.push(chars.join("").trimEnd());
        line = last + tok;
      } else {
        lines.push(line.trimEnd());
        line = tok.trimStart();
      }
      if (lines.length >= maxLines) break outer;
    }
    if (line.trim() || para.trim() === "") lines.push(line.trimEnd());
    if (lines.length >= maxLines) break;
  }

  // 是否有被截掉的內容
  const full = paragraphs.map((p) => p.trim()).join("");
  const shown = lines.slice(0, maxLines).join("").replace(/\s/g, "");
  if (lines.length > maxLines || shown.length < full.replace(/\s/g, "").length) {
    const kept = lines.slice(0, maxLines);
    let last = kept[kept.length - 1] ?? "";
    while (last && ctx.measureText(last + "…").width > maxWidth) last = Array.from(last).slice(0, -1).join("");
    kept[kept.length - 1] = last.replace(/[，。、,.\s]+$/u, "") + "…";
    return kept;
  }
  return lines;
}

/** 單行文字太寬時縮小字級 */
function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, maxWidth: number, min = 20): number {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (s > min && ctx.measureText(text).width > maxWidth) {
    s -= 2;
    ctx.font = `${weight} ${s}px ${FONT}`;
  }
  return s;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* ---------- 海與船：Voyage.tsx 的簡化版（同樣 360×150 座標） ---------- */

function drawVoyage(ctx: CanvasRenderingContext2D, c: Palette, position: number, arrived: boolean) {
  const p = Math.max(0, Math.min(1, position));
  const startX = 34;
  const endX = 300;
  const boatX = startX + (endX - startX) * p;
  const waterY = 96;
  const fill = (d: string, color: string) => {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(d));
  };

  // 天空與海
  roundRect(ctx, 0, 0, 360, 150, 20);
  ctx.fillStyle = c["--color-sea-50"];
  ctx.fill();
  fill(`M0 ${waterY} H360 V130 a20 20 0 0 1 -20 20 H20 a20 20 0 0 1 -20 -20 Z`, c["--color-sea-100"]);
  ctx.beginPath();
  ctx.arc(292, 34, 12, 0, Math.PI * 2);
  ctx.fillStyle = c["--color-sun-100"];
  ctx.fill();

  // 雲
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = WHITE;
  for (const [x, y, rx, ry] of [
    [80, 32, 22, 7],
    [94, 27, 12, 7],
    [190, 22, 16, 5],
  ]) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 終點小島與燈塔
  fill(`M${endX + 6} ${waterY + 1} q20 -22 46 0 Z`, c["--color-leaf-300"]);
  ctx.fillStyle = WHITE;
  ctx.strokeStyle = c["--color-sea-300"];
  ctx.lineWidth = 1.2;
  roundRect(ctx, endX + 26, waterY - 30, 7, 22, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = c["--color-coral-100"];
  ctx.fillRect(endX + 26, waterY - 22, 7, 4);
  fill(`M${endX + 24.5} ${waterY - 30} h10 l-5 -6 Z`, c["--color-sea-400"]);
  if (arrived) {
    ctx.beginPath();
    ctx.arc(endX + 29.5, waterY - 37, 3, 0, Math.PI * 2);
    ctx.fillStyle = c["--color-sun-400"];
    ctx.fill();
  }

  // 起點碼頭
  ctx.strokeStyle = c["--color-sand-300"];
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  for (const [x1, y1, x2, y2] of [
    [startX - 22, waterY - 2, startX - 6, waterY - 2],
    [startX - 18, waterY - 2, startX - 18, waterY + 8],
    [startX - 10, waterY - 2, startX - 10, waterY + 8],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // 航線
  const lineY = waterY + 14;
  ctx.save();
  ctx.setLineDash([3, 6]);
  ctx.strokeStyle = c["--color-sea-200"];
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(startX, lineY);
  ctx.lineTo(endX + 14, lineY);
  ctx.stroke();
  ctx.restore();
  if (p > 0) {
    ctx.strokeStyle = c["--color-leaf-500"];
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(startX, lineY);
    ctx.lineTo(boatX, lineY);
    ctx.stroke();
  }
  for (const m of [0.25, 0.5, 0.75]) {
    ctx.beginPath();
    ctx.arc(startX + (endX - startX) * m, lineY, 3, 0, Math.PI * 2);
    ctx.fillStyle = p >= m ? c["--color-leaf-500"] : WHITE;
    ctx.strokeStyle = p >= m ? c["--color-leaf-500"] : c["--color-sea-300"];
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
  }

  // 浪
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = WHITE;
  ctx.lineWidth = 1.6;
  for (const d of ["M60 128 q6 -4 12 0 t12 0", "M170 134 q6 -4 12 0 t12 0", "M250 124 q6 -4 12 0 t12 0"]) {
    ctx.stroke(new Path2D(d));
  }
  ctx.restore();

  // 船
  ctx.save();
  ctx.translate(boatX, waterY);
  ctx.strokeStyle = c["--color-ink-700"];
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(0, -40);
  ctx.stroke();
  const sail = new Path2D("M1.5 -38 Q18 -22 15 -8 H1.5 Z");
  ctx.fillStyle = WHITE;
  ctx.fill(sail);
  ctx.strokeStyle = c["--color-sea-400"];
  ctx.lineWidth = 1.4;
  ctx.lineJoin = "round";
  ctx.stroke(sail);
  fill("M-1.5 -30 Q-12 -18 -10 -8 H-1.5 Z", c["--color-sea-200"]);
  fill("M0 -40 l8 3 l-8 3 Z", c["--color-leaf-500"]);
  fill("M-20 -5 H21 Q18 7 8 8 H-10 Q-18 6 -20 -5 Z", c["--color-sea-500"]);
  ctx.strokeStyle = c["--color-sea-700"];
  ctx.beginPath();
  ctx.moveTo(-20, -5);
  ctx.lineTo(21, -5);
  ctx.stroke();
  ctx.fillStyle = WHITE;
  for (const x of [-8, 0, 8]) {
    ctx.beginPath();
    ctx.arc(x, 1, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ---------- 整張卡 ---------- */

/** 把成果卡畫到 1080×1350 的 canvas 上 */
export function drawShareCard(canvas: HTMLCanvasElement, data: ShareCardData) {
  const W = SHARE_CARD_WIDTH;
  const H = SHARE_CARD_HEIGHT;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas 2d unavailable");
  const c = readPalette();
  const PAD = 88;
  const innerW = W - PAD * 2;

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  // 米白底
  ctx.fillStyle = c["--color-sand-50"];
  ctx.fillRect(0, 0, W, H);

  /* 上方：標籤、房名、日期 */
  let y = 128;
  ctx.font = `500 30px ${FONT}`;
  ctx.fillStyle = c["--color-sea-600"];
  ctx.fillText("拍拍 Paipai・旅程成果", PAD, y);

  if (data.ongoing) {
    const tag = "旅程進行中";
    ctx.font = `500 28px ${FONT}`;
    const tw = ctx.measureText(tag).width;
    const bw = tw + 48;
    const bh = 52;
    roundRect(ctx, W - PAD - bw, y - 38, bw, bh, bh / 2);
    ctx.fillStyle = c["--color-sun-100"];
    ctx.fill();
    ctx.fillStyle = c["--color-sun-700"];
    ctx.textAlign = "center";
    ctx.fillText(tag, W - PAD - bw / 2, y - 2);
    ctx.textAlign = "left";
  }

  // 房名：先縮字放一行，放不下才換兩行
  y += 32;
  let nameSize = fitFont(ctx, data.roomName, 600, 64, innerW, 52);
  let nameLH = nameSize + 18;
  if (ctx.measureText(data.roomName).width > innerW) {
    nameSize = 56;
    nameLH = 72;
    ctx.font = `600 ${nameSize}px ${FONT}`;
  }
  ctx.fillStyle = c["--color-ink-900"];
  for (const line of wrapText(ctx, data.roomName, innerW, 2)) {
    y += nameLH;
    ctx.fillText(line, PAD, y);
  }

  y += 54;
  ctx.font = `400 32px ${FONT}`;
  ctx.fillStyle = c["--color-ink-500"];
  ctx.fillText(data.dateRange, PAD, y);
  const topEnd = y + 36;

  /* 下方（由下往上固定）：署名、結語、分隔線、累積量、四個數字 */
  const footerY = H - 60;
  const closingY = footerY - 80;
  const dividerY = closingY - 66;
  const totalY = dividerY - 44;
  const statsBottom = totalY - 50;
  const statsH = 164;
  const statsTop = statsBottom - statsH;

  /* 共同目標：在數字上方。空間不夠時改兩行，讓船至少有一定大小 */
  const missionLH = 58;
  const missionLabelH = 48;
  const layoutMission = (maxLines: number) => {
    ctx.font = `400 38px ${FONT}`;
    const lines = wrapText(ctx, data.mission.trim() || "—", innerW - 30, maxLines);
    const top = statsTop - 48 - (missionLabelH + lines.length * missionLH);
    return { lines, top, availH: top - 36 - topEnd };
  };
  let mission = layoutMission(3);
  if (mission.availH < 200) mission = layoutMission(2);
  const { lines: missionLines, top: missionTop, availH } = mission;

  /* 海與船：填滿中間的空間，維持 360:150 比例 */
  const scale = Math.min(innerW / 360, availH / 150);
  const vw = 360 * scale;
  const vh = 150 * scale;
  const vx = (W - vw) / 2;
  const vy = topEnd + (availH - vh) / 2;
  ctx.save();
  ctx.translate(vx, vy);
  ctx.scale(scale, scale);
  drawVoyage(ctx, c, data.boatPosition, data.arrived);
  ctx.restore();

  // 共同目標
  ctx.font = `500 28px ${FONT}`;
  ctx.fillStyle = c["--color-ink-500"];
  ctx.fillText("我們的共同目標", PAD, missionTop + 30);
  // 左側細線
  ctx.fillStyle = c["--color-sea-300"];
  roundRect(ctx, PAD, missionTop + missionLabelH + 10, 6, missionLines.length * missionLH - 6, 3);
  ctx.fill();
  ctx.font = `400 38px ${FONT}`;
  ctx.fillStyle = c["--color-ink-700"];
  missionLines.forEach((line, i) => {
    ctx.fillText(line, PAD + 30, missionTop + missionLabelH + 42 + i * missionLH);
  });

  // 四個數字（白底卡片）
  roundRect(ctx, PAD, statsTop, innerW, statsH, 32);
  ctx.fillStyle = WHITE;
  ctx.fill();
  ctx.strokeStyle = c["--color-line"];
  ctx.lineWidth = 2;
  ctx.stroke();
  const colW = innerW / data.stats.length;
  ctx.textAlign = "center";
  data.stats.forEach((s, i) => {
    const cx = PAD + colW * i + colW / 2;
    if (i > 0) {
      ctx.fillStyle = c["--color-line"];
      ctx.fillRect(PAD + colW * i - 1, statsTop + 36, 2, statsH - 72);
    }
    fitFont(ctx, s.value, 600, 60, colW - 44);
    ctx.fillStyle = c["--color-ink-900"];
    ctx.fillText(s.value, cx, statsTop + 86);
    fitFont(ctx, s.label, 400, 28, colW - 20);
    ctx.fillStyle = c["--color-ink-500"];
    ctx.fillText(s.label, cx, statsTop + 132);
  });

  // 累積量
  fitFont(ctx, data.totalText, 400, 34, innerW);
  ctx.fillStyle = c["--color-ink-700"];
  ctx.fillText(data.totalText, W / 2, totalY);

  // 分隔線
  ctx.fillStyle = c["--color-line"];
  ctx.fillRect(PAD, dividerY, innerW, 2);

  // 結語
  fitFont(ctx, data.closing, 600, 48, innerW);
  ctx.fillStyle = c["--color-leaf-600"];
  ctx.fillText(data.closing, W / 2, closingY);

  // 署名
  ctx.font = `500 26px ${FONT}`;
  ctx.fillStyle = c["--color-ink-300"];
  ctx.fillText("拍拍 Paipai", W / 2, footerY);
  ctx.textAlign = "left";
}

/** 產生 PNG Blob */
export async function renderShareCard(data: ShareCardData): Promise<Blob> {
  if (typeof document !== "undefined" && document.fonts?.ready) await document.fonts.ready;
  const canvas = document.createElement("canvas");
  drawShareCard(canvas, data);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob failed"))), "image/png");
  });
}

/** 檔名不能有的字元換掉 */
function fileName(roomName: string): string {
  const safe = roomName.replace(/[\\/:*?"<>|\s]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  return `拍拍-${safe || "旅程"}-成果卡.png`;
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export type ShareResult = "shared" | "downloaded" | "cancelled";

/**
 * 產生成果卡並分享：支援檔案分享（多半是手機）就叫出系統分享面板，否則下載 PNG。
 * 使用者取消分享回傳 "cancelled"；其他錯誤丟出。
 */
export async function shareCardImage(data: ShareCardData): Promise<ShareResult> {
  const blob = await renderShareCard(data);
  const name = fileName(data.roomName);
  const file = new File([blob], name, { type: "image/png" });

  if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: `${data.roomName}・旅程成果` });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
      // 產生圖片太久失去使用者手勢（iOS 常見 NotAllowedError）→ 改下載
      if (!(e instanceof DOMException && e.name === "NotAllowedError")) throw e;
    }
  }
  download(blob, name);
  return "downloaded";
}
