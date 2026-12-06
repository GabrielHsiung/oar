import type { MetadataRoute } from "next";

/** PWA 基本安裝（PRD §14、§17 P1）＋捷徑。service worker（public/sw.js）只做通知，不做離線快取。 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "拍拍 Paipai",
    short_name: "拍拍",
    description: "跟朋友拍一張，一起往前。Together, We Move Forward.",
    id: "/",
    start_url: "/snap",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "zh-Hant-TW",
    background_color: "#f5f9fd",
    theme_color: "#f5f9fd",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // 長按主畫面圖示的捷徑（網頁版的 widget 替代方案）
    shortcuts: [
      {
        name: "拍一張",
        short_name: "快門",
        description: "打開相機，拍一張打卡",
        url: "/snap",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "開始計時",
        short_name: "計時",
        description: "打開房間，一鍵開始計時",
        url: "/rooms?quick=timer",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "聊天",
        short_name: "聊天",
        description: "看看夥伴們在說什麼",
        url: "/rooms?quick=chat",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}
