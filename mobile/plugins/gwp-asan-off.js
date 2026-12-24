/**
 * Android：關掉 GWP-ASan（AndroidManifest <application android:gwpAsanMode="never">）。
 *
 * 為什麼：Android 14 起系統預設對每個 App 抽樣開啟 GWP-ASan。被抽中的那次釋放記憶體時，它會用 frame pointer
 * 往回追呼叫堆疊；Hermes 有些工作在自己切出來的堆疊上跑（backtrace 最底是 hoost_make_fcontext），往回追會跨過
 * 堆疊邊界的保護頁 → SIGSEGV（SEGV_ACCERR）。E2E 冷開機偶發當機的 tombstone 正是
 * libc android_unsafe_frame_pointer_chase ← gwp_asan::...::RecordBacktrace ← GuardedPoolAllocator::deallocate ← libhermesvm.so。
 * 這不是 App 程式的錯，但真的手機（Android 14+）一樣可能遇到，所以直接關掉這個抽樣偵錯器。
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { withAndroidManifest, AndroidConfig } = require("expo/config-plugins");

module.exports = function withGwpAsanOff(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    app.$["android:gwpAsanMode"] = "never";
    return cfg;
  });
};
