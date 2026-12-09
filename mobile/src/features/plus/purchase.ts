/**
 * 拍拍 Plus 的購買介面（docs/RN-UX.md §6.9）。
 * App 內購買必須走商店內購（建議 RevenueCat）；還沒接好之前，這裡誠實地回「即將推出」，
 * 畫面上的按鈕也顯示「即將推出」——不做假的付款流程、不改資料庫的方案欄位。
 *
 * 接 RevenueCat 時只要改這個檔案：
 *   PURCHASES_READY = true
 *   purchasePlus(period) → Purchases.purchasePackage(…)；成功後伺服器（webhook）更新 profiles.plan／plan_until，
 *   App 用 refresh() 讀回來。
 *   restorePurchases() → Purchases.restorePurchases()
 */
export type PlusPeriod = "monthly" | "yearly";

export const PURCHASES_READY = false;

export const PLUS_PRICES: Record<PlusPeriod, { label: string; price: string | null; note?: string }> = {
  monthly: { label: "月繳", price: null },
  yearly: { label: "年繳", price: null, note: "省 30%" },
};

export type PurchaseResult = { ok: true } | { ok: false; reason: "coming_soon" | "cancelled" | "failed"; message: string };

const COMING_SOON = "Plus 即將推出，開放訂閱時會在 App 裡通知你 💛";

export async function purchasePlus(_period: PlusPeriod): Promise<PurchaseResult> {
  if (!PURCHASES_READY) return { ok: false, reason: "coming_soon", message: COMING_SOON };
  return { ok: false, reason: "failed", message: "沒有完成購買，等一下再試一次。" };
}

export async function restorePurchases(): Promise<PurchaseResult> {
  if (!PURCHASES_READY) return { ok: false, reason: "coming_soon", message: "還沒有可以恢復的購買紀錄。" };
  return { ok: false, reason: "failed", message: "沒有找到購買紀錄。" };
}
