/**
 * 番茄鐘（時間型任務的專注／休息循環）。
 *
 *   <PomodoroDriver />（app/_layout.tsx 掛一次）：到點自動暫停／繼續（從時間戳算，背景也準）、排本機通知、前景 Toast。
 *   const pomo = usePomodoro(session)：畫面用的狀態與動作。
 *   <PomoStrip>、<PomoCountdown>、<PomoModeSwitch>、<PomodoroSheet>、<WheelPicker>：畫面零件。
 * 純邏輯在 model.ts（可單獨測試）；狀態存 MMKV（store.ts）；通知在 notify.ts。
 */
export { PomodoroDriver } from "./PomodoroDriver";
export { usePomodoro, type Pomodoro } from "./usePomodoro";
export { PomoCountdown, PomoModeSwitch, PomoRing, PomoStrip, PomodoroSheet } from "./ui";
export { WheelPicker } from "./WheelPicker";
export { formatCountdown, pomoLabel, type PomoState } from "./model";
