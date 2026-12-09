import { haptics } from "@/lib/haptics";
import { useToast } from "@/ui/Toast";
import { useSyncError } from "./store";

/** 同步失敗（被丟掉的寫入、讀不到伺服器）→ 頂部 Toast＋Warning 觸感。放在 ToastProvider 裡一次就好。 */
export function SyncErrorToast() {
  const toast = useToast();
  useSyncError((message) => {
    haptics.warning();
    toast(message);
  });
  return null;
}
