import { ToastProvider } from "@/components/ui/Toast";
import { PrototypeProvider } from "@/lib/store/prototype-store";
import { SyncErrorToast } from "@/lib/store/SyncErrorToast";

/** 登入後的 App 區：提供 資料（示範模式：localStorage；正式模式：Supabase）與提示訊息 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <PrototypeProvider>
      <ToastProvider>
        {children}
        <SyncErrorToast />
      </ToastProvider>
    </PrototypeProvider>
  );
}
