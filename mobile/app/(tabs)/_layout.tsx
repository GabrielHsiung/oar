import { Tabs } from "expo-router/js-tabs";
import { TabBar } from "@/features/nav/TabBar";
import { useTheme } from "@/theme";

/** 打開 App 就是相機（快門）；分頁順序 旅程｜快門｜我；切換沒有動畫（docs/RN-UX.md §2.1） */
export const unstable_settings = { initialRouteName: "index" };

export default function TabsLayout() {
  const { c } = useTheme();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, animation: "none", sceneStyle: { backgroundColor: c.bg }, lazy: true }}
    >
      <Tabs.Screen name="rooms" options={{ title: "旅程" }} />
      <Tabs.Screen name="index" options={{ title: "快門" }} />
      <Tabs.Screen name="me" options={{ title: "我" }} />
    </Tabs>
  );
}
