/** タブ画面の並び、アイコン、画面遷移時の表示設定を定義する。 */
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import React, { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ExpiryReminderScheduler } from "@/components/ExpiryReminderScheduler";
import { HapticTab } from "@/components/haptic-tab";
import { useAuth } from "@/contexts/AuthContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLocale } from "@/hooks/useLocale";
import { setI18nLocale, t } from "@/i18n";

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const primaryColor = "#2bee7c";
  const inactiveColor = colorScheme === "dark" ? "#9ca3af" : "#6b7280";
  const { isLoading } = useAuth();
  const resolvedLocale = useLocale();

  // 解決されたロケールが変更された時に i18n を更新
  useEffect(() => {
    setI18nLocale(resolvedLocale);
  }, [resolvedLocale]);

  // 開発モードチェック
  const isDev = process.env.EXPO_PUBLIC_DEV_MODE === "true";

  // ログイン必須にしない＝ゲストでもタブ利用可能

  // ローディング中は何も表示しない（開発モード以外）
  if (!isDev && isLoading) {
    return (
      <View
        className="flex-1 items-center justify-center"
        style={{
          backgroundColor: colorScheme === "dark" ? "#102218" : "#f6f8f7",
        }}
      >
        <ActivityIndicator size="large" color={primaryColor} />
      </View>
    );
  }

  return (
    <>
      <ExpiryReminderScheduler />
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: primaryColor,
          tabBarInactiveTintColor: inactiveColor,
          headerShown: false,
          tabBarButton: HapticTab,
          tabBarStyle: {
            backgroundColor: colorScheme === "dark" ? "#102218" : "#ffffff",
            borderTopColor: colorScheme === "dark" ? "#1f2937" : "#e5e7eb",
            paddingBottom: insets.bottom + 4,
            paddingTop: 12,
            height: 60 + insets.bottom,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: "600",
            marginBottom: 2,
          },
          tabBarIconStyle: {
            marginTop: 4,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={() => {
            // resolvedLocale を参照して、変更時に再評価されるようにする
            // i18n.locale を明示的に設定してから t() を呼び出す
            setI18nLocale(resolvedLocale);
            return {
              title: t("tabs.home"),
              tabBarIcon: ({ color, size }) => (
                <MaterialCommunityIcons name="home" size={size} color={color} />
              ),
            };
          }}
        />
        <Tabs.Screen
          name="fridge"
          options={() => {
            setI18nLocale(resolvedLocale);
            return {
              title: t("tabs.fridge"),
              tabBarIcon: ({ color, size }) => (
                <MaterialCommunityIcons
                  name="fridge"
                  size={size}
                  color={color}
                />
              ),
            };
          }}
        />
        <Tabs.Screen
          name="recipes"
          options={() => {
            setI18nLocale(resolvedLocale);
            return {
              title: t("tabs.recipes"),
              tabBarIcon: ({ color, size }) => (
                <MaterialCommunityIcons
                  name="chef-hat"
                  size={size}
                  color={color}
                />
              ),
            };
          }}
        />
        <Tabs.Screen
          name="shopping"
          options={() => {
            setI18nLocale(resolvedLocale);
            return {
              title: t("tabs.shopping"),
              tabBarIcon: ({ color, size }) => (
                <MaterialCommunityIcons name="cart" size={size} color={color} />
              ),
            };
          }}
        />
        <Tabs.Screen
          name="settings"
          options={() => {
            setI18nLocale(resolvedLocale);
            return {
              title: t("tabs.settings"),
              tabBarIcon: ({ color, size }) => (
                <MaterialCommunityIcons name="cog" size={size} color={color} />
              ),
            };
          }}
        />
      </Tabs>
    </>
  );
}
