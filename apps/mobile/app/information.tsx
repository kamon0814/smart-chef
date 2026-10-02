/**
 * Information Screen
 * お知らせ・ニュース一覧画面
 */

import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLocale } from "@/hooks/useLocale";
import { t } from "@/i18n";
import { AppBannerAd, APP_BANNER_HEIGHT } from "@/components/ads/BannerAd";
import * as informationStorage from "@/services/informationStorage";
import { Information } from "@/services/informationStorage";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  InteractionManager,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function InformationScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const insets = useSafeAreaInsets();
  useLocale();
  const [information, setInformation] = useState<Information[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isBannerVisible, setIsBannerVisible] = useState(false);

  const loadInformation = useCallback(async () => {
    try {
      const all = await informationStorage.getAllInformation();
      setInformation(all);
      setUnreadCount(all.filter((i) => !i.read).length);
    } catch (error) {
      console.error("Failed to load information:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      const task = InteractionManager.runAfterInteractions(() => {
        loadInformation();
      });
      return () => task.cancel();
    }, [loadInformation])
  );

  const handleInformationPress = async (info: Information) => {
    // 既読にする
    if (!info.read) {
      await informationStorage.markAsRead(info.id);
      await loadInformation();
    }

    // 詳細画面へ遷移
    router.push({
      pathname: "/information-detail",
      params: { informationData: JSON.stringify(info) },
    } as any);
  };

  const handleMarkAllAsRead = async () => {
    try {
      await informationStorage.markAllAsRead();
      await loadInformation();
    } catch (error) {
      console.error("Failed to mark all as read:", error);
    }
  };

  const getInformationIcon = (type: Information["type"]) => {
    switch (type) {
      case "release":
        return "party-popper";
      case "update":
        return "update";
      case "feature":
        return "star";
      default:
        return "information";
    }
  };

  const getInformationColor = (type: Information["type"]) => {
    switch (type) {
      case "release":
        return "#2bee7c";
      case "update":
        return "#3b82f6";
      case "feature":
        return "#f59e0b";
      default:
        return "#6b7280";
    }
  };

  return (
    <View
      className={`flex-1 ${
        isDark ? "bg-background-dark" : "bg-background-light"
      }`}
    >
      {/* Top Navigation Bar */}
      <View
        className={`flex-row items-center justify-between p-4 border-b ${
          isDark
            ? "bg-background-dark/90 border-white/10"
            : "bg-white/90 border-gray-100"
        }`}
        style={{ paddingTop: insets.top + 12 }}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          className="w-12 h-12 items-center justify-center"
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={24}
            color={isDark ? "white" : "#111814"}
          />
        </TouchableOpacity>
        <Text
          className={`text-lg font-bold flex-1 text-center ${
            isDark ? "text-white" : "text-gray-900"
          }`}
        >
          {t("information.title")}
        </Text>
        <View className="w-12" />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          flexGrow: 1,
          paddingBottom: (isBannerVisible ? APP_BANNER_HEIGHT : 0) + 16,
        }}
      >
        {loading ? (
          <View className="flex-1 items-center justify-center py-20">
            <ActivityIndicator size="large" color={isDark ? "#9ca3af" : "#6b7280"} />
            <Text
              className={`mt-3 text-sm ${
                isDark ? "text-gray-400" : "text-gray-500"
              }`}
            >
              {t("common.loading")}
            </Text>
          </View>
        ) : information.length === 0 ? (
          <View className="flex-1 items-center justify-center py-20 px-6">
            <View
              className={`w-24 h-24 rounded-full items-center justify-center mb-6 ${
                isDark ? "bg-white/10" : "bg-gray-100"
              }`}
            >
              <MaterialCommunityIcons
                name="information-outline"
                size={48}
                color={isDark ? "#9ca3af" : "#6b7280"}
              />
            </View>
            <Text
              className={`text-xl font-bold mb-3 text-center ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("information.noItems")}
            </Text>
            <Text
              className={`text-base text-center ${
                isDark ? "text-gray-400" : "text-gray-600"
              }`}
            >
              {t("information.noItemsDesc")}
            </Text>
          </View>
        ) : (
          <>
            {/* ヘッダーアクション */}
            {unreadCount > 0 && (
              <View className="px-4 pt-4 pb-2">
                <TouchableOpacity
                  onPress={handleMarkAllAsRead}
                  className={`self-end px-4 py-2 rounded-lg ${
                    isDark ? "bg-white/10" : "bg-gray-100"
                  }`}
                >
                  <Text
                    className={`text-sm font-medium ${
                      isDark ? "text-gray-300" : "text-gray-700"
                    }`}
                  >
                    {t("information.markAllAsRead")}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* 情報リスト */}
            <View className="px-4 py-2">
              {information.map((info) => {
                const iconColor = getInformationColor(info.type);
                const isUnread = !info.read;

                return (
                  <TouchableOpacity
                    key={info.id}
                    onPress={() => handleInformationPress(info)}
                    className={`mb-3 rounded-xl p-4 border ${
                      isUnread
                        ? isDark
                          ? "bg-primary/10 border-primary/30"
                          : "bg-primary/5 border-primary/30"
                        : isDark
                        ? "bg-white/5 border-white/10"
                        : "bg-white border-gray-200"
                    }`}
                  >
                    <View className="flex-row items-start gap-3">
                      <View
                        className="w-10 h-10 rounded-full items-center justify-center flex-shrink-0"
                        style={{
                          backgroundColor: isDark
                            ? `${iconColor}20`
                            : `${iconColor}15`,
                        }}
                      >
                        <MaterialCommunityIcons
                          name={getInformationIcon(info.type)}
                          size={20}
                          color={iconColor}
                        />
                      </View>
                      <View className="flex-1">
                        <View className="flex-row items-start justify-between gap-2 mb-1">
                          <Text
                            className={`text-base font-semibold flex-1 ${
                              isDark ? "text-white" : "text-gray-900"
                            }`}
                          >
                            {info.title}
                          </Text>
                          {isUnread && (
                            <View className="w-2 h-2 rounded-full bg-primary flex-shrink-0 mt-2" />
                          )}
                        </View>
                        <Text
                          className={`text-sm leading-5 mb-2 ${
                            isDark ? "text-gray-300" : "text-gray-700"
                          }`}
                        >
                          {info.message}
                        </Text>
                        <Text
                          className={`text-xs ${
                            isDark ? "text-gray-500" : "text-gray-400"
                          }`}
                        >
                          {new Date(info.createdAt).toLocaleString(undefined, {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </Text>
                      </View>
                      <MaterialCommunityIcons
                        name="chevron-right"
                        size={20}
                        color={isDark ? "#6b7280" : "#9ca3af"}
                      />
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

      </ScrollView>
      <AppBannerAd onVisibilityChange={setIsBannerVisible} />
    </View>
  );
}
