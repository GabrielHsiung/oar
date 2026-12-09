import { CelebrationLayer } from "@/components/motion/CelebrationLayer";
import { PageTransition } from "@/components/motion/PageTransition";
import { AppNav } from "@/components/ui/AppNav";
import { OfflineBadge } from "@/components/ui/OfflineBadge";
import { ToastProvider } from "@/components/ui/Toast";
import { PrototypeProvider } from "@/lib/store/prototype-store";
import { SyncErrorToast } from "@/lib/store/SyncErrorToast";

/**
 * 登入後的 App 區：提供 資料（示範模式：localStorage；正式模式：Supabase）、提示訊息、換頁動畫與完成煙火。
 * OfflineBadge：正式模式的離線／待同步小膠囊（沒網路也能先記，連上自動同步）。
 * AppNav：/snap、/rooms、/me、/explore 底部的「旅程｜快門｜我」（房間裡用 RoomShell 自己的導覽）。
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <PrototypeProvider>
      <ToastProvider>
        <PageTransition>{children}</PageTransition>
        <AppNav />
        <SyncErrorToast />
        <OfflineBadge />
        <CelebrationLayer />
      </ToastProvider>
    </PrototypeProvider>
  );
}
