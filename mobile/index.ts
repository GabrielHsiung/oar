/**
 * App 進入點（package.json "main"）。
 * 1. expo-router（原本的 "expo-router/entry"）
 * 2. Android 桌面小工具的 headless 任務（react-native-android-widget）：系統要畫小工具時
 *    會在背景載入這個 bundle 並呼叫 widgetTaskHandler（src/features/widgets/android/taskHandler.tsx）。
 */
import "expo-router/entry";
import { Platform } from "react-native";
import { registerWidgetTaskHandler } from "react-native-android-widget";
import { widgetTaskHandler } from "@/features/widgets/android/taskHandler";

if (Platform.OS === "android") registerWidgetTaskHandler(widgetTaskHandler);
