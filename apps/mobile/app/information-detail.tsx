/**
 * Information Detail Screen
 * お知らせ詳細画面
 */

import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLocale } from "@/hooks/useLocale";
import { t } from "@/i18n";
import { Information } from "@/services/informationStorage";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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

// getTypeLabel と RELEASE_APP_INTRO はコンポーネント内で動的に生成

export default function InformationDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const insets = useSafeAreaInsets();
  useLocale();

  const [info] = useState<Information | null>(() => {
    try {
      const data = params.informationData as string;
      if (data) return JSON.parse(data);
      return null;
    } catch {
      return null;
    }
  });

  const getTypeLabel = (type: Information["type"]) => {
    switch (type) {
      case "release":
        return t("information.typeRelease");
      case "update":
        return t("information.typeUpdate");
      case "feature":
        return t("information.typeFeature");
      default:
        return t("information.typeDefault");
    }
  };

  /** リリースお知らせ用のアプリ紹介文 */
  const RELEASE_APP_INTRO = {
    title: t("information.appIntroTitle"),
    sections: [
      t("information.appIntroLead"),
      t("information.appIntroHeading"),
      `${t("information.appIntroFeature1")} … ${t(
        "information.appIntroFeature1Desc"
      )}`,
      `${t("information.appIntroFeature2")} … ${t(
        "information.appIntroFeature2Desc"
      )}`,
      `${t("information.appIntroFeature3")} … ${t(
        "information.appIntroFeature3Desc"
      )}`,
      `${t("information.appIntroFeature4")} … ${t(
        "information.appIntroFeature4Desc"
      )}`,
      t("information.appIntroClosing"),
    ],
  };

  if (!info) {
    return (
      <View className="flex-1 items-center justify-center">
        <Text className="text-red-500">{t("information.notFound")}</Text>
      </View>
    );
  }

  const iconColor = getInformationColor(info.type);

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
          className={`text-xl font-bold flex-1 text-center ${
            isDark ? "text-white" : "text-gray-900"
          }`}
        >
          {t("information.title")}
        </Text>
        <View className="w-12" />
      </View>

      <ScrollView className="flex-1">
        <View className="px-4 pt-6 pb-4">
          {/* タイプバッジ + 日付 */}
          <View className="flex-row items-center gap-3 mb-5">
            <View
              className="flex-row items-center gap-1.5 px-3 py-2 rounded-full"
              style={{ backgroundColor: `${iconColor}22` }}
            >
              <MaterialCommunityIcons
                name={getInformationIcon(info.type)}
                size={16}
                color={iconColor}
              />
              <Text className="text-sm font-bold" style={{ color: iconColor }}>
                {getTypeLabel(info.type)}
              </Text>
            </View>
            <Text
              className={`text-sm font-medium ${
                isDark ? "text-gray-400" : "text-gray-500"
              }`}
            >
              {new Date(info.createdAt).toLocaleString(undefined, {
                year: "numeric",
                month: "long",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </Text>
          </View>

          {/* タイトル */}
          <Text
            className={`text-[26px] font-extrabold leading-tight mb-5 ${
              isDark ? "text-white" : "text-gray-900"
            }`}
          >
            {info.title}
          </Text>

          {/* 本文 */}
          <Text
            className={`text-[17px] leading-[1.75] font-medium ${
              isDark ? "text-gray-300" : "text-gray-700"
            }`}
          >
            {info.message}
          </Text>

          {/* リリースお知らせの場合：アプリ紹介 */}
          {info.id === "release_announcement" && (
            <View
              className={`mt-8 pt-6 rounded-2xl px-5 pb-5 ${
                isDark ? "bg-white/8" : "bg-gray-100"
              }`}
            >
              <Text
                className={`text-xl font-extrabold mb-5 ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
              >
                {RELEASE_APP_INTRO.title}
              </Text>
              {RELEASE_APP_INTRO.sections.map((paragraph, index) => {
                const isLead = index === 0;
                const isHeading = index === 1;
                const isFeature =
                  index >= 2 && index <= 5 && paragraph.startsWith("・");
                const isClosing = index === 6;
                const featureMatch =
                  isFeature && paragraph.includes("…")
                    ? paragraph.split("…", 2)
                    : null;
                return (
                  <View
                    key={index}
                    className={`mb-4 last:mb-0 ${isHeading ? "mt-6" : ""}`}
                  >
                    {isLead && (
                      <Text
                        className={`text-[17px] leading-[1.8] font-semibold ${
                          isDark ? "text-gray-200" : "text-gray-800"
                        }`}
                      >
                        {paragraph}
                      </Text>
                    )}
                    {isHeading && (
                      <Text
                        className={`text-[17px] font-extrabold tracking-wide ${
                          isDark ? "text-white" : "text-gray-900"
                        }`}
                      >
                        {paragraph}
                      </Text>
                    )}
                    {isFeature && featureMatch && (
                      <Text
                        className={`text-[16px] leading-[1.75] ${
                          isDark ? "text-gray-300" : "text-gray-700"
                        }`}
                      >
                        <Text className="font-bold">
                          {featureMatch[0].trim()}
                        </Text>
                        <Text> … {featureMatch[1].trim()}</Text>
                      </Text>
                    )}
                    {isFeature && !featureMatch && (
                      <Text
                        className={`text-[16px] leading-[1.75] ${
                          isDark ? "text-gray-300" : "text-gray-700"
                        }`}
                      >
                        {paragraph}
                      </Text>
                    )}
                    {isClosing && (
                      <Text
                        className={`text-[17px] leading-[1.8] font-semibold ${
                          isDark ? "text-gray-200" : "text-gray-800"
                        }`}
                      >
                        {paragraph}
                      </Text>
                    )}
                    {!isLead && !isHeading && !isFeature && !isClosing && (
                      <Text
                        className={`text-[16px] leading-[1.75] ${
                          isDark ? "text-gray-300" : "text-gray-700"
                        }`}
                      >
                        {paragraph}
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
          )}

          {/* アクションリンク */}
          {info.actionUrl && (
            <TouchableOpacity
              onPress={() => router.push(info.actionUrl as any)}
              className="mt-6 flex-row items-center gap-2 px-4 py-3 rounded-xl bg-primary/10"
            >
              <MaterialCommunityIcons
                name="open-in-new"
                size={18}
                color="#2bee7c"
              />
              <Text className="text-sm font-bold text-primary">
                {t("information.viewDetails")}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={{ paddingBottom: insets.bottom + 16 }} />
      </ScrollView>
    </View>
  );
}
