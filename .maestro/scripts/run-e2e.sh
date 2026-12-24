#!/usr/bin/env bash
# 在已經開好的 Android 模擬器上跑全部 Maestro 流程（CI：.github/workflows/mobile-e2e.yml；本機有模擬器也能跑）。
#   bash .maestro/scripts/run-e2e.sh <apk> <輸出資料夾> [裝置名稱]
# 輸出：<out>/screenshots/*.png、<out>/maestro/<flow>/（Maestro 除錯輸出）、<out>/junit/*.xml、
#       <out>/logcat-app.txt（App／ReactNativeJS／當機）、<out>/logcat-full.txt.gz、<out>/summary.md、<out>/summary.json
# 單一流程失敗不會中斷其他流程；結束碼永遠 0（結果看 summary）。
set -uo pipefail

APK="${1:?apk path}"
OUT="${2:?output dir}"
DEVICE="${3:-device}"
APP_ID="app.paipai.social"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
FLOWS_DIR="$ROOT/.maestro/flows"
ONLY="${E2E_ONLY:-}" # 例如 E2E_ONLY="01_camera 05_room"

mkdir -p "$OUT/screenshots" "$OUT/maestro" "$OUT/junit"
OUT="$(cd "$OUT" && pwd)"
export PATH="$PATH:$HOME/.maestro/bin"
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true

echo "::group::裝置資訊"
adb devices
adb shell getprop ro.build.version.release
adb shell wm size
adb shell wm density
echo "::endgroup::"

# 小螢幕（例如 E2E_WM_SIZE=720x1520 E2E_WM_DENSITY=320 → 360×760dp）
if [ -n "${E2E_WM_SIZE:-}" ]; then adb shell wm size "$E2E_WM_SIZE"; fi
if [ -n "${E2E_WM_DENSITY:-}" ]; then adb shell wm density "$E2E_WM_DENSITY"; fi

# 模擬器剛開機時系統 App（Pixel Launcher 等）常跳「isn't responding」對話框蓋住整個畫面：關掉錯誤／ANR 對話框，等系統穩定
adb shell settings put global hide_error_dialogs 1 || true
adb shell settings put secure anr_show_background 0 || true
adb shell input keyevent 82 || true
sleep 25
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS > /dev/null 2>&1 || true

# 動畫全關（模擬器上比較穩），螢幕不要睡
adb shell settings put global window_animation_scale 0 || true
adb shell settings put global transition_animation_scale 0 || true
adb shell settings put global animator_duration_scale 0 || true
adb shell svc power stayon true || true

echo "::group::安裝 APK"
adb install -r -g "$APK"
echo "::endgroup::"

adb logcat -c || true
adb logcat -v threadtime > "$OUT/logcat-full.txt" 2>/dev/null &
LOGCAT_PID=$!

# 開機檢查：直接打開 App 等 20 秒，存畫面與畫面結構（testID 對不到時看這個）
adb shell monkey -p "$APP_ID" -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1 || true
sleep 20
adb exec-out screencap -p > "$OUT/screenshots/00_boot.png" || true
timeout 120 maestro hierarchy > "$OUT/hierarchy-boot.json" 2> "$OUT/hierarchy-boot.err" || true
echo "::group::開機畫面的 testID／文字（hierarchy）"
grep -oE '"(resource-id|text|accessibilityText)" *: *"[^"]+"' "$OUT/hierarchy-boot.json" | sort | uniq -c | sort -rn | head -80 || true
head -c 600 "$OUT/hierarchy-boot.err" 2>/dev/null || true
echo "::endgroup::"
adb shell am force-stop "$APP_ID" || true

STARTED=$(date +%s)
for flow in "$FLOWS_DIR"/*.yaml; do
  name="$(basename "$flow" .yaml)"
  if [ -n "$ONLY" ] && ! grep -qw "$name" <<<"$ONLY"; then continue; fi
  echo "::group::流程 $name"
  work="$OUT/maestro/$name"
  mkdir -p "$work"
  t0=$(date +%s)
  : > "$work/.start"
  # 前景視窗記錄（看返回鍵是不是把 App 關掉了）：每 2 秒取樣，只記變化
  ( last=""; while true; do cur="$(adb shell dumpsys window </dev/null 2>/dev/null | grep -m1 -E 'mCurrentFocus' | sed 's/.*mCurrentFocus=//')"; if [ "$cur" != "$last" ]; then echo "$(date +%T) $cur"; last="$cur"; fi; sleep 2; done ) > "$work/focus.txt" 2>&1 &
  FOCUS_PID=$!
  # 截圖（takeScreenshot）存在工作目錄：每支流程一個資料夾，最後再全部收進 screenshots/
  (
    cd "$work" &&
      timeout 900 maestro test \
        --format junit --output "$OUT/junit/$name.xml" \
        --debug-output "$work/debug" \
        --test-output-dir "$work/output" \
        "$flow"
  ) > "$work/stdout.txt" 2>&1
  code=$?
  kill "$FOCUS_PID" 2>/dev/null || true
  echo "前景視窗變化（$name）："; cat "$work/focus.txt"
  # 有些 Maestro 版本把 takeScreenshot 存在流程檔旁邊或 repo 根目錄：一起收進來
  find "$ROOT/.maestro" "$ROOT" -maxdepth 2 -newer "$work/.start" -name '*.png' -not -path "$OUT/*" 2>/dev/null | while read -r f; do mv "$f" "$work/"; done
  echo "$code" > "$work/exit_code"
  # 流程沒過：把當下畫面結構（testID／文字／位置／深度）存成文字檔，看得出是「元素不存在」還是「選擇器寫錯」
  if [ "$code" != "0" ]; then
    timeout 90 maestro hierarchy > "$work/hierarchy.json" 2>/dev/null || true
    python3 "$ROOT/.maestro/scripts/flatten-hierarchy.py" "$work/hierarchy.json" > "$OUT/hierarchy-fail-$name.txt" 2>&1 || true
    rm -f "$work/hierarchy.json"
  fi
  echo "$(( $(date +%s) - t0 ))" > "$work/seconds"
  tail -n 60 "$work/stdout.txt"
  echo "::endgroup::"
  echo "流程 $name 結束（exit $code，$(cat "$work/seconds") 秒）"
done
echo "全部流程花了 $(( $(date +%s) - STARTED )) 秒"

kill "$LOGCAT_PID" 2>/dev/null || true
sleep 1

# 截圖收在一起（檔名本來就有編號前綴）；Maestro 失敗時自動拍的放 failures/
find "$OUT/maestro" -type f -name '*.png' | while read -r f; do
  base="$(basename "$f")"
  case "$base" in
    screenshot-*) mkdir -p "$OUT/screenshots/failures"; flow="$(echo "$f" | sed -E "s#^$OUT/maestro/([^/]+)/.*#\1#")"; cp "$f" "$OUT/screenshots/failures/${flow}__${base}" ;;
    *) cp "$f" "$OUT/screenshots/$base" ;;
  esac
done

# logcat：只留 App 相關（JS 錯誤、紅屏、原生當機）
APP_PIDS="$(grep -oE "Start proc [0-9]+:$APP_ID" "$OUT/logcat-full.txt" | grep -oE '[0-9]+' | sort -u | tr '\n' '|' | sed 's/|$//')"
{
  echo "# App 程序：${APP_PIDS:-（沒抓到 Start proc，改用關鍵字）}"
  grep -E "ReactNativeJS|ReactNative|AndroidRuntime|FATAL|$APP_ID|Hermes|expo|Expo|E unknown:React| DEBUG |crash_dump|tombstone" "$OUT/logcat-full.txt"
  if [ -n "$APP_PIDS" ]; then grep -E "^[0-9-]+ [0-9:.]+ +($APP_PIDS) " "$OUT/logcat-full.txt" | grep -E " [EWF] "; fi
} | grep -v " I Maestro " | awk '!seen[$0]++' > "$OUT/logcat-app.txt"
# 同一句一直重複（洗版）時：列出最常出現的訊息（去掉時間與 pid），檔案只留最後 20 MB（GitHub 單檔上限 100 MB）
echo "::group::logcat 最常出現的訊息（前 15）"
sed -E 's/^[0-9-]+ [0-9:.]+ +[0-9]+ +[0-9]+ //' "$OUT/logcat-app.txt" | cut -c1-200 | sed -E 's/[0-9]+/#/g' | sort | uniq -c | sort -rn | head -n 15 || true
echo "::endgroup::"
if [ "$(stat -c %s "$OUT/logcat-app.txt")" -gt 20000000 ]; then
  { echo "# （太大，只留最後 20 MB）"; tail -c 20000000 "$OUT/logcat-app.txt"; } > "$OUT/logcat-app.tmp" && mv "$OUT/logcat-app.tmp" "$OUT/logcat-app.txt"
fi
grep -cE "ReactNativeJS.*(Error|Warning)|FATAL EXCEPTION" "$OUT/logcat-app.txt" > "$OUT/logcat-error-count" || true
gzip -f "$OUT/logcat-full.txt"

echo "::group::logcat（App 的錯誤／警告，最後 60 行）"
grep -E " [EF] |ReactNativeJS" "$OUT/logcat-app.txt" | tail -n 60 || true
echo "::endgroup::"
python3 "$ROOT/.maestro/scripts/summarize.py" "$OUT" "$DEVICE" || echo "summarize 失敗"
exit 0
