import { ChoiceRow, Group, SettingsPage } from "@/features/settings/ui";
import { useLanguagePref } from "@/features/settings/prefs";
import { useToast } from "@/ui/Toast";

/**
 * 設定 › 語言。拍拍目前只有繁體中文；不放還沒翻譯好的語言。
 * 「跟隨系統」先記在這台裝置，等其他語言推出就會跟著手機的語言切換。
 */
export default function LanguageScreen() {
  const [lang, setLang] = useLanguagePref();
  const toast = useToast();
  return (
    <SettingsPage title="語言">
      <Group inset={18} footer="拍拍目前只有繁體中文。選「跟隨系統」的話，等其他語言推出，就會自動跟著手機的語言切換。">
        <ChoiceRow
          title="繁體中文"
          subtitle="台灣"
          selected={lang === "zh-TW"}
          onSelect={() => {
            setLang("zh-TW");
            toast("已設定：繁體中文");
          }}
        />
        <ChoiceRow
          title="跟隨系統"
          subtitle="現在一樣顯示繁體中文"
          selected={lang === "system"}
          onSelect={() => {
            setLang("system");
            toast("已設定：跟隨系統");
          }}
        />
      </Group>
    </SettingsPage>
  );
}
