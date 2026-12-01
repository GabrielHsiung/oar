import type { MetadataRoute } from "next";

/** PWA 基本安裝（PRD §14、§17 P1）。不含 service worker，離線之後再做。 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "同航 OAR",
    short_name: "同航",
    description: "和夥伴一起出發，記得初衷，看見共同完成的成果。Together, We Move Forward.",
    id: "/",
    start_url: "/rooms",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "zh-Hant-TW",
    background_color: "#fbfaf6",
    theme_color: "#fbfaf6",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
