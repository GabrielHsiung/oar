/** 拍照工具：把相機畫面或選到的圖片裁成置中正方形（1080px JPEG） */

export const SNAP_SIZE = 1080;
const QUALITY = 0.85;

function squareCanvas(src: CanvasImageSource, width: number, height: number, mirror: boolean): HTMLCanvasElement {
  const side = Math.min(width, height);
  const sx = (width - side) / 2;
  const sy = (height - side) / 2;
  const out = Math.min(SNAP_SIZE, Math.max(1, Math.round(side)));
  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("瀏覽器不支援拍照");
  if (mirror) {
    ctx.translate(out, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(src, sx, sy, side, side, 0, 0, out, out);
  return canvas;
}

function canvasToFile(canvas: HTMLCanvasElement): Promise<File> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(new File([b], `snap-${Date.now()}.jpg`, { type: "image/jpeg" })) : reject(new Error("拍照失敗，再試一次"))),
      "image/jpeg",
      QUALITY,
    ),
  );
}

/** 從正在播放的相機 <video> 拍一張（前鏡頭會左右翻轉，跟預覽看到的一樣） */
export function snapFromVideo(video: HTMLVideoElement, mirror: boolean): Promise<File> {
  const w = video.videoWidth;
  const h = video.videoHeight;
  if (!w || !h) return Promise.reject(new Error("相機還在準備中"));
  return canvasToFile(squareCanvas(video, w, h, mirror));
}

/** 從相簿選的圖片裁成正方形 */
export async function snapFromFile(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) throw new Error("請選一張照片");
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (bitmap) {
    const f = await canvasToFile(squareCanvas(bitmap, bitmap.width, bitmap.height, false));
    bitmap.close();
    return f;
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("讀不到這張照片"));
      el.src = url;
    });
    return await canvasToFile(squareCanvas(img, img.naturalWidth, img.naturalHeight, false));
  } finally {
    URL.revokeObjectURL(url);
  }
}
