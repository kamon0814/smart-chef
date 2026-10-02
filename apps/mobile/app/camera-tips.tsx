/**
 * 撮り方のコツ
 * 食材スキャンで認識されやすくするための撮影のヒント
 */

import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLocale } from "@/hooks/useLocale";
import { t } from "@/i18n";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** 文字用：視認性の高い濃い緑 */
const PRIMARY_TEXT = "#1a9b5c";

// TIPS, AVOID_TIPS, CHECKLIST はコンポーネント内で動的に生成

export default function CameraTipsScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const insets = useSafeAreaInsets();
  useLocale();

  const TIPS = [
    {
      number: "1",
      title: t("cameraTips.tip1Title"),
      point: t("cameraTips.tip1Point"),
      body: t("cameraTips.tip1Body"),
    },
    {
      number: "2",
      title: t("cameraTips.tip2Title"),
      point: t("cameraTips.tip2Point"),
      body: t("cameraTips.tip2Body"),
    },
    {
      number: "3",
      title: t("cameraTips.tip3Title"),
      point: t("cameraTips.tip3Point"),
      body: t("cameraTips.tip3Body"),
    },
    {
      number: "4",
      title: t("cameraTips.tip4Title"),
      point: t("cameraTips.tip4Point"),
      body: t("cameraTips.tip4Body"),
    },
  ];

  const AVOID_TIPS = [
    { text: t("cameraTips.avoid1"), icon: "weather-night" as const },
    {
      text: t("cameraTips.avoid2"),
      icon: "package-variant" as const,
    },
    {
      text: t("cameraTips.avoid3"),
      icon: "image-filter-tilt-shift" as const,
    },
  ];

  const CHECKLIST = [
    t("cameraTips.checklist1"),
    t("cameraTips.checklist2"),
    t("cameraTips.checklist3"),
    t("cameraTips.checklist4"),
  ];

  return (
    <View
      className={`flex-1 ${
        isDark ? "bg-background-dark" : "bg-background-light"
      }`}
    >
      {/* ヘッダー */}
      <View
        className={`flex-row items-center px-4 border-b ${
          isDark
            ? "bg-background-dark border-white/10"
            : "bg-white border-gray-200"
        }`}
        style={{ paddingTop: insets.top + 8, paddingBottom: 12 }}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          className="p-2 -ml-2"
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={24}
            color={isDark ? "white" : "#111814"}
          />
        </TouchableOpacity>
        <Text
          className={`flex-1 text-center text-xl font-bold ${
            isDark ? "text-white" : "text-gray-900"
          }`}
        >
          {t("cameraTips.title")}
        </Text>
        <View className="w-10" />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 24,
          paddingBottom: insets.bottom + 32,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* ヒーローセクション */}
        <View
          className={`mb-8 rounded-2xl overflow-hidden ${
            isDark ? "bg-primary/15" : "bg-primary/10"
          }`}
          style={{
            borderWidth: 1,
            borderColor: isDark
              ? "rgba(45,238,124,0.25)"
              : "rgba(45,238,124,0.3)",
          }}
        >
          <View className="p-6">
            <View className="flex-row items-center gap-3 mb-3">
              <View
                className="w-14 h-14 rounded-2xl items-center justify-center"
                style={{ backgroundColor: "rgba(45,238,124,0.2)" }}
              >
                <MaterialCommunityIcons
                  name="camera-enhance"
                  size={28}
                  color={PRIMARY_TEXT}
                />
              </View>
              <View className="flex-1">
                <Text
                  className={`text-xl font-bold ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("cameraTips.heroTitle")}
                </Text>
                <Text
                  className={`text-base mt-1 ${
                    isDark ? "text-gray-400" : "text-gray-600"
                  }`}
                >
                  {t("cameraTips.heroDesc")}
                </Text>
              </View>
            </View>
            <View
              className={`flex-row flex-wrap gap-2 mt-4 pt-4 ${
                isDark
                  ? "border-t border-white/10"
                  : "border-t border-gray-200/80"
              }`}
            >
              {CHECKLIST.map((item, i) => (
                <View
                  key={i}
                  className={`flex-row items-center gap-1.5 px-3 py-1.5 rounded-full ${
                    isDark ? "bg-white/10" : "bg-white/80"
                  }`}
                >
                  <MaterialCommunityIcons
                    name="check-circle"
                    size={16}
                    color={PRIMARY_TEXT}
                  />
                  <Text
                    className={`text-sm font-medium ${
                      isDark ? "text-gray-300" : "text-gray-700"
                    }`}
                  >
                    {item}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* 各コツ */}
        {TIPS.map((tip, index) => (
          <View
            key={index}
            className={`mb-5 rounded-2xl overflow-hidden ${
              isDark ? "bg-white/5" : "bg-white"
            }`}
            style={{
              borderWidth: 1,
              borderColor: isDark
                ? "rgba(255,255,255,0.06)"
                : "rgba(0,0,0,0.04)",
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: isDark ? 0 : 0.04,
              shadowRadius: 4,
              elevation: 2,
            }}
          >
            <View
              className="absolute left-0 top-0 bottom-0 w-1"
              style={{ backgroundColor: PRIMARY_TEXT }}
            />
            <View className="flex-row gap-4 p-5 pl-6">
              <View
                className="w-12 h-12 rounded-xl items-center justify-center flex-shrink-0"
                style={{ backgroundColor: "rgba(45,238,124,0.15)" }}
              >
                <Text
                  className="text-xl font-black"
                  style={{ color: PRIMARY_TEXT }}
                >
                  {tip.number}
                </Text>
              </View>
              <View className="flex-1 min-w-0">
                <View className="flex-row items-center gap-2 mb-1">
                  <Text
                    className={`text-lg font-bold ${
                      isDark ? "text-white" : "text-gray-900"
                    }`}
                  >
                    {tip.title}
                  </Text>
                  <View
                    className={`px-2.5 py-1 rounded-md ${
                      isDark ? "bg-primary/20" : "bg-primary/15"
                    }`}
                  >
                    <Text
                      className="text-sm font-bold"
                      style={{ color: PRIMARY_TEXT }}
                    >
                      {tip.point}
                    </Text>
                  </View>
                </View>
                <Text
                  className={`text-base leading-7 ${
                    isDark ? "text-gray-400" : "text-gray-600"
                  }`}
                >
                  {tip.body}
                </Text>
              </View>
            </View>
          </View>
        ))}

        {/* 避けたいこと */}
        <View
          className={`mt-2 mb-4 rounded-2xl p-5 ${
            isDark
              ? "bg-red-500/10 border border-red-500/20"
              : "bg-amber-50/80 border border-amber-200/60"
          }`}
        >
          <View className="flex-row items-center gap-2 mb-4">
            <MaterialCommunityIcons
              name="alert-circle-outline"
              size={22}
              color={isDark ? "#f87171" : "#d97706"}
            />
            <Text
              className={`text-lg font-bold ${
                isDark ? "text-red-300" : "text-amber-800"
              }`}
            >
              {t("cameraTips.avoidTitle")}
            </Text>
          </View>
          <View className="gap-3">
            {AVOID_TIPS.map((item, i) => (
              <View
                key={i}
                className={`flex-row items-center gap-3 ${
                  isDark ? "bg-white/5" : "bg-white/60"
                } rounded-xl px-4 py-3`}
              >
                <MaterialCommunityIcons
                  name={item.icon}
                  size={20}
                  color={isDark ? "#f87171" : "#b45309"}
                />
                <Text
                  className={`flex-1 text-base ${
                    isDark ? "text-gray-300" : "text-amber-900"
                  }`}
                >
                  {item.text}
                </Text>
                <MaterialCommunityIcons
                  name="close-circle"
                  size={18}
                  color={isDark ? "#f87171" : "#d97706"}
                />
              </View>
            ))}
          </View>
        </View>

        {/* まとめ */}
        <View
          className={`rounded-2xl p-5 ${
            isDark ? "bg-white/5" : "bg-gray-100/80"
          }`}
        >
          <View className="flex-row items-center gap-2 mb-2">
            <MaterialCommunityIcons
              name="lightbulb-on-outline"
              size={24}
              color={PRIMARY_TEXT}
            />
            <Text
              className={`text-lg font-bold ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("cameraTips.summaryTitle")}
            </Text>
          </View>
          <Text
            className={`text-base leading-7 ${
              isDark ? "text-gray-400" : "text-gray-600"
            }`}
          >
            {t("cameraTips.summaryBody")}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}
