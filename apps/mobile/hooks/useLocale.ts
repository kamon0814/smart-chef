/** 保存済みの言語設定と端末ロケールを統合し、変更を画面へ通知する。 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLocales } from "expo-localization";
import { useEffect, useState } from "react";
import { setI18nLocale } from "@/i18n";

// AsyncStorage のキー（SecureStore ではないので @ と : は問題なし）
const LOCALE_STORAGE_KEY = "@smart_chef:locale";

export type LocalePreference = "ja" | "en" | "system";

let listeners: Array<(locale: LocalePreference) => void> = [];
let currentLocalePreference: LocalePreference = "system";
let resolved: string = "ja";

const resolveLocale = (pref: LocalePreference): string => {
  if (pref === "system") {
    const deviceLocales = getLocales();
    const lang = deviceLocales?.[0]?.languageCode ?? "ja";
    return lang === "en" ? "en" : "ja";
  }
  return pref;
};

export const setLocale = async (locale: LocalePreference) => {
  try {
    await AsyncStorage.setItem(LOCALE_STORAGE_KEY, locale);
    currentLocalePreference = locale;
    resolved = resolveLocale(locale);
    setI18nLocale(resolved);
    listeners.forEach((listener) => listener(locale));
  } catch (error) {
    console.error("Failed to save locale preference:", error);
  }
};

export const getStoredLocale = async (): Promise<LocalePreference> => {
  try {
    const stored = await AsyncStorage.getItem(LOCALE_STORAGE_KEY);
    return (stored as LocalePreference) || "system";
  } catch (error) {
    console.error("Failed to load locale preference:", error);
    return "system";
  }
};

export const useLocale = (): string => {
  const [localePreference, setLocalePreference] =
    useState<LocalePreference>("system");

  useEffect(() => {
    // 初回読み込み
    getStoredLocale().then((pref) => {
      currentLocalePreference = pref;
      resolved = resolveLocale(pref);
      setI18nLocale(resolved);
      setLocalePreference(pref);
    });

    // リスナーを登録（setLocale が呼ばれた時に通知を受ける）
    const listener = (locale: LocalePreference) => {
      currentLocalePreference = locale;
      resolved = resolveLocale(locale);
      setI18nLocale(resolved);
      setLocalePreference(locale);
    };
    listeners.push(listener);

    return () => {
      listeners = listeners.filter((l) => l !== listener);
    };
  }, []);

  return resolveLocale(localePreference);
};
