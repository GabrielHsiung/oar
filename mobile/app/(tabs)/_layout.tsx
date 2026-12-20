import { Tabs } from "expo-router/js-tabs";
import { TabBar } from "@/features/nav/TabBar";
import { useTheme } from "@/theme";
import { useT } from "@/i18n";

/**
 * 打開 App 就是相機（拍照）；分頁順序 動態｜旅程｜拍照｜探索｜我；切換沒有動畫（docs/RN-REVIEW.md）。
 * 動態（像 IG 滑貼文）與探索（公開房間）原本是從相機／旅程 push 的頁面，2026-12-10 改成分頁。
 */
export const unstable_settings = { initialRouteName: "index" };

export default function TabsLayout() {
  const { tr } = useT();
  const { c } = useTheme();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      // 返回鍵：在其他分頁先回到相機（打開 App 的第一頁），在相機頁才離開 App（和 IG／YouTube 一樣）
      backBehavior="initialRoute"
      screenOptions={{ headerShown: false, animation: "none", sceneStyle: { backgroundColor: c.bg }, lazy: true }}
    >
      <Tabs.Screen name="feed" options={{ title: tr("nav.feed") }} />
      <Tabs.Screen name="rooms" options={{ title: tr("common.journeys") }} />
      <Tabs.Screen name="index" options={{ title: tr("nav.camera") }} />
      <Tabs.Screen name="explore" options={{ title: tr("nav.explore") }} />
      <Tabs.Screen name="me" options={{ title: tr("common.me") }} />
    </Tabs>
  );
}
