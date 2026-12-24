/**
 * @paipai/core：拍拍的共用純邏輯（網頁 Next.js 與 App Expo 都 import）。
 * 規則：這裡不能 import DOM／localStorage／IndexedDB／window／next／react-native；
 * 需要平台能力時用 ./platform.ts 注入。
 *
 * 也可以直接 import 子路徑，例如 "@paipai/core/selectors"。
 */
export * from "./types";
export * from "./i18n";
export * from "./dates";
export * from "./format";
export * from "./plans";
export * from "./frames";
export * from "./selectors";
export * from "./recap";
export * from "./platform";
export * from "./store/nudge-text";
export * from "./store/mappers";
export * from "./store/diff";
export * from "./store/actions";
export * from "./store/supabase-backend";
export { createSeed, SEED_VERSION } from "./mock/seed";
export * from "./auth/email";
export * from "./auth/oauth-name";
export * from "./auth/needs-welcome";
export * from "./encourage";
