import { ToastProvider } from "@/components/ui/Toast";
import { PrototypeProvider } from "@/lib/store/prototype-store";

/** 登入後的 App 區：提供 Prototype 資料與提示訊息 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <PrototypeProvider>
      <ToastProvider>{children}</ToastProvider>
    </PrototypeProvider>
  );
}
