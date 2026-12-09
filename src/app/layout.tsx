import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "拍拍 Paipai",
  description: "跟朋友拍一張，一起往前。Together, We Move Forward.",
  appleWebApp: { capable: true, title: "拍拍", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // 像原生 App：不能縮放（也避免 iOS 點輸入框時自動放大）
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#f5f9fd",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-Hant-TW">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
