import { Tabs } from "expo-router/js-tabs";
import { TabBar } from "@/features/nav/TabBar";
import { useTheme } from "@/theme";
import { useT } from "@/i18n";

/** 打開 App 就是相機（快門）；分頁順序 旅程｜快門｜我；切換沒有動畫（docs/RN-UX.md §2.1） */
export const unstable_settings = { initialRouteName: "index" };

export default function TabsLayout() {
  const { tr } = useT();
  const { c } = useTheme();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, animation: "none", sceneStyle: { backgroundColor: c.bg }, lazy: true }}
    >
      <Tabs.Screen name="rooms" options={{ title: tr("common.journeys") }} />
      <Tabs.Screen name="index" options={{ title: tr("nav.shutter") }} />
      <Tabs.Screen name="me" options={{ title: tr("common.me") }} />
    </Tabs>
  );
}
