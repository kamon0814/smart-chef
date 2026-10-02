/**
 * Recipe Generation Info Screen
 * レシピ生成についての説明画面
 */

import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLocale } from "@/hooks/useLocale";
import { t } from "@/i18n";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function RecipeGenerationInfoScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const insets = useSafeAreaInsets();
  useLocale();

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
          {t("recipeGenerationInfo.title")}
        </Text>
        <View className="w-12" />
      </View>

      <ScrollView className="flex-1 px-4 py-6">
        {/* メイン説明 */}
        <View className="mb-6">
          <View className="flex-row items-center gap-3 mb-4">
            <View className="w-12 h-12 rounded-full bg-primary/20 items-center justify-center">
              <MaterialCommunityIcons
                name="chef-hat"
                size={24}
                color="#2bee7c"
              />
            </View>
            <Text
              className={`text-3xl font-bold flex-1 ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("recipeGenerationInfo.mainTitle")}
            </Text>
          </View>

          <View
            className={`rounded-xl p-4 mb-4 ${
              isDark
                ? "bg-primary/10 border border-primary/20"
                : "bg-primary/5 border border-primary/20"
            }`}
          >
            <View className="flex-row items-start gap-3">
              <MaterialCommunityIcons
                name="information"
                size={24}
                color="#2bee7c"
                style={{ marginTop: 2 }}
              />
              <View className="flex-1">
                <Text
                  className={`text-lg font-semibold leading-7 mb-2 ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("recipeGenerationInfo.mainInfoTitle")}
                </Text>
                <Text
                  className={`text-base leading-7 ${
                    isDark ? "text-gray-300" : "text-gray-700"
                  }`}
                >
                  {t("recipeGenerationInfo.mainInfoDesc")}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* 設定項目について */}
        <View className="mb-6">
          <View className="flex-row items-center gap-3 mb-4">
            <MaterialCommunityIcons
              name="cog"
              size={24}
              color={isDark ? "#2bee7c" : "#16a34a"}
            />
            <Text
              className={`text-2xl font-bold ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("recipeGenerationInfo.settingsTitle")}
            </Text>
          </View>

          <View
            className={`rounded-xl p-4 mb-3 ${
              isDark
                ? "bg-white/5 border border-white/10"
                : "bg-white border border-gray-200"
            }`}
          >
            <View className="flex-row items-start gap-3 mb-3">
              <MaterialCommunityIcons
                name="account-group"
                size={22}
                color={isDark ? "#2bee7c" : "#16a34a"}
                style={{ marginTop: 2 }}
              />
              <View className="flex-1">
                <Text
                  className={`text-lg font-semibold mb-2 ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("recipeGenerationInfo.servingsTitle")}
                </Text>
                <Text
                  className={`text-base leading-7 ${
                    isDark ? "text-gray-300" : "text-gray-700"
                  }`}
                >
                  {t("recipeGenerationInfo.servingsDesc")}
                </Text>
              </View>
            </View>
          </View>

          <View
            className={`rounded-xl p-4 ${
              isDark
                ? "bg-white/5 border border-white/10"
                : "bg-white border border-gray-200"
            }`}
          >
            <View className="flex-row items-start gap-3">
              <MaterialCommunityIcons
                name="food"
                size={22}
                color={isDark ? "#2bee7c" : "#16a34a"}
                style={{ marginTop: 2 }}
              />
              <View className="flex-1">
                <Text
                  className={`text-lg font-semibold mb-2 ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("recipeGenerationInfo.categoryTitle")}
                </Text>
                <Text
                  className={`text-base leading-7 ${
                    isDark ? "text-gray-300" : "text-gray-700"
                  }`}
                >
                  {t("recipeGenerationInfo.categoryDesc")}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* 注意事項 */}
        <View className="mb-6">
          <View className="flex-row items-center gap-3 mb-4">
            <MaterialCommunityIcons
              name="alert-circle"
              size={24}
              color="#f59e0b"
            />
            <Text
              className={`text-2xl font-bold ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("recipeGenerationInfo.noticeTitle")}
            </Text>
          </View>

          <View
            className={`rounded-xl p-4 border ${
              isDark
                ? "bg-amber-500/10 border-amber-500/20"
                : "bg-amber-50 border-amber-200"
            }`}
          >
            <View className="space-y-3">
              <View className="flex-row items-start gap-3">
                <MaterialCommunityIcons
                  name="alert"
                  size={18}
                  color="#f59e0b"
                  style={{ marginTop: 2 }}
                />
                <Text
                  className={`text-base leading-7 flex-1 ${
                    isDark ? "text-amber-100" : "text-amber-900"
                  }`}
                >
                  {t("recipeGenerationInfo.notice1")}
                </Text>
              </View>
              <View className="flex-row items-start gap-3">
                <MaterialCommunityIcons
                  name="alert"
                  size={20}
                  color="#f59e0b"
                  style={{ marginTop: 2 }}
                />
                <Text
                  className={`text-base leading-7 flex-1 ${
                    isDark ? "text-amber-100" : "text-amber-900"
                  }`}
                >
                  {t("recipeGenerationInfo.notice2")}
                </Text>
              </View>
              <View className="flex-row items-start gap-3">
                <MaterialCommunityIcons
                  name="alert"
                  size={20}
                  color="#f59e0b"
                  style={{ marginTop: 2 }}
                />
                <Text
                  className={`text-base leading-7 flex-1 ${
                    isDark ? "text-amber-100" : "text-amber-900"
                  }`}
                >
                  {t("recipeGenerationInfo.notice3")}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* 使い方のコツ */}
        <View className="mb-6">
          <View className="flex-row items-center gap-3 mb-4">
            <MaterialCommunityIcons
              name="lightbulb-on"
              size={24}
              color={isDark ? "#2bee7c" : "#16a34a"}
            />
            <Text
              className={`text-2xl font-bold ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("recipeGenerationInfo.tipsTitle")}
            </Text>
          </View>

          <View
            className={`rounded-xl p-4 ${
              isDark
                ? "bg-white/5 border border-white/10"
                : "bg-white border border-gray-200"
            }`}
          >
            <View className="space-y-3">
              <View className="flex-row items-start gap-3">
                <MaterialCommunityIcons
                  name="check-circle"
                  size={20}
                  color="#2bee7c"
                  style={{ marginTop: 2 }}
                />
                <Text
                  className={`text-base leading-7 flex-1 ${
                    isDark ? "text-gray-300" : "text-gray-700"
                  }`}
                >
                  {t("recipeGenerationInfo.tip1")}
                </Text>
              </View>
              <View className="flex-row items-start gap-3">
                <MaterialCommunityIcons
                  name="check-circle"
                  size={20}
                  color="#2bee7c"
                  style={{ marginTop: 2 }}
                />
                <Text
                  className={`text-base leading-7 flex-1 ${
                    isDark ? "text-gray-300" : "text-gray-700"
                  }`}
                >
                  {t("recipeGenerationInfo.tip2")}
                </Text>
              </View>
              <View className="flex-row items-start gap-3">
                <MaterialCommunityIcons
                  name="check-circle"
                  size={20}
                  color="#2bee7c"
                  style={{ marginTop: 2 }}
                />
                <Text
                  className={`text-base leading-7 flex-1 ${
                    isDark ? "text-gray-300" : "text-gray-700"
                  }`}
                >
                  {t("recipeGenerationInfo.tip3")}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={{ paddingBottom: insets.bottom + 16 }} />
      </ScrollView>
    </View>
  );
}
