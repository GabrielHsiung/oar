import { CelebrationLayer } from "@/components/motion/CelebrationLayer";
import { PageTransition } from "@/components/motion/PageTransition";
import { ToastProvider } from "@/components/ui/Toast";
import { PrototypeProvider } from "@/lib/store/prototype-store";
import { SyncErrorToast } from "@/lib/store/SyncErrorToast";

/** 登入後的 App 區：提供 資料（示範模式：localStorage；正式模式：Supabase）、提示訊息、換頁動畫與完成煙火 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <PrototypeProvider>
      <ToastProvider>
        <PageTransition>{children}</PageTransition>
        <SyncErrorToast />
        <CelebrationLayer />
      </ToastProvider>
    </PrototypeProvider>
  );
}
