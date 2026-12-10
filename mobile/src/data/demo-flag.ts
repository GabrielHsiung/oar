/**
 * 示範模式（DEMO）：用 `EXPO_PUBLIC_DEMO=1` 建置的 App 不用登入、完全離線，跑 @paipai/core 的示範資料
 * （和網頁版示範模式同一份 seed）。只給自動化測試（.github/workflows/mobile-e2e.yml）與展示用；
 * 一般建置這個值是 false（打包時就決定，所以示範相關的程式與圖片不會進一般版的 bundle）。
 *
 * 這個檔案不 import 任何東西：i18n、auth、photos 都可以安全引用，不會循環依賴。
 */
export const DEMO = process.env.EXPO_PUBLIC_DEMO === "1";

/** 示範資料裡「我」的 id（packages/core/src/mock/seed.ts 的 ME） */
export const DEMO_USER_ID = "u-me";
