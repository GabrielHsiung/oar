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
import { localized, tr } from "@/i18n";
export type PlusPeriod = "monthly" | "yearly";

export const PURCHASES_READY = false;

export const PLUS_PRICES: Record<PlusPeriod, { label: string; price: string | null; note?: string }> = localized(() => ({
  monthly: { label: tr("plus.monthly"), price: null },
  yearly: { label: tr("plus.yearly"), price: null, note: tr("plus.save30") },
}));

export type PurchaseResult = { ok: true } | { ok: false; reason: "coming_soon" | "cancelled" | "failed"; message: string };


export async function purchasePlus(_period: PlusPeriod): Promise<PurchaseResult> {
  if (!PURCHASES_READY) return { ok: false, reason: "coming_soon", message: tr("plus.plusIsComingSoonWell") };
  return { ok: false, reason: "failed", message: tr("plus.thePurchaseDidntGoThrough") };
}

export async function restorePurchases(): Promise<PurchaseResult> {
  if (!PURCHASES_READY) return { ok: false, reason: "coming_soon", message: tr("plus.noPurchasesToRestoreYet") };
  return { ok: false, reason: "failed", message: tr("plus.noPurchasesFound") };
}
