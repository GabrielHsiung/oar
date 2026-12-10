import { ChoiceRow, Group, SettingsPage } from "@/features/settings/ui";
import { APP_LOCALES, getLocale, LOCALES, trIn, useLanguagePref, useT, type LanguagePref } from "@/i18n";
import { haptics } from "@/lib/haptics";
import { useToast } from "@/ui/Toast";

/**
 * 設定 › 語言：跟隨系統／繁體中文／English（選項清單來自 src/i18n/locales 的登記表，新增語言會自動多一個選項）。
 * 每個語言都用它自己的文字寫（「繁體中文」「English」），「跟隨系統」用現在的語言。
 * 存在這台裝置（MMKV `paipai-prefs`，登出也不會清掉）；切換立刻生效，不用重開。
 */
export default function LanguageScreen() {
  const { tr, locale } = useT();
  const [pref, setPref] = useLanguagePref();
  const toast = useToast();

  const choose = (next: LanguagePref) => {
    if (next === pref) return;
    haptics.select();
    setPref(next);
    // 用切換後的語言說「已設定」
    const now = getLocale();
    toast(trIn(now, "language.set", { name: next === "system" ? trIn(now, "language.system") : LOCALES[now].meta.nativeName }));
  };

  return (
    <SettingsPage title={tr("language.title")}>
      <Group inset={18} footer={`${tr("language.footer")}\n\n${tr("language.serverNote")}`}>
        <ChoiceRow
          title={tr("language.system")}
          subtitle={tr("language.systemNow", { name: LOCALES[locale].meta.nativeName })}
          selected={pref === "system"}
          onSelect={() => choose("system")}
        />
        {APP_LOCALES.map((l) => (
          <ChoiceRow key={l} title={LOCALES[l].meta.nativeName} subtitle={LOCALES[l].meta.region || undefined} selected={pref === l} onSelect={() => choose(l)} />
        ))}
      </Group>
    </SettingsPage>
  );
}
