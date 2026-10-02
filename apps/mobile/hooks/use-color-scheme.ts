/** 保存済みのテーマ設定と端末設定を統合して現在の配色を通知する。 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { useColorScheme as useSystemColorScheme } from "react-native";

const THEME_STORAGE_KEY = "@theme_preference";

export type ColorScheme = "light" | "dark" | null;
export type ThemePreference = "light" | "dark" | "system";

let listeners: Array<(theme: ThemePreference) => void> = [];
let currentTheme: ThemePreference = "system";

export const setColorScheme = async (theme: ThemePreference) => {
  try {
    await AsyncStorage.setItem(THEME_STORAGE_KEY, theme);
    currentTheme = theme;
    listeners.forEach((listener) => listener(theme));
  } catch (error) {
    console.error("Failed to save theme preference:", error);
  }
};

export const getStoredTheme = async (): Promise<ThemePreference> => {
  try {
    const stored = await AsyncStorage.getItem(THEME_STORAGE_KEY);
    return (stored as ThemePreference) || "system";
  } catch (error) {
    console.error("Failed to load theme preference:", error);
    return "system";
  }
};

export const useColorScheme = (): ColorScheme => {
  const systemColorScheme = useSystemColorScheme();
  const [themePreference, setThemePreference] =
    useState<ThemePreference>("system");

  useEffect(() => {
    // 初期ロード
    getStoredTheme().then(setThemePreference);

    // リスナー登録
    const listener = (theme: ThemePreference) => {
      setThemePreference(theme);
    };
    listeners.push(listener);

    return () => {
      listeners = listeners.filter((l) => l !== listener);
    };
  }, []);

  // テーマ設定に基づいて実際の色スキームを返す
  if (themePreference === "system") {
    return systemColorScheme ?? null;
  }
  return themePreference;
};
