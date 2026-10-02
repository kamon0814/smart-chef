/**
 * ヘルプ画面
 */

import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLocale } from "@/hooks/useLocale";
import { t } from "@/i18n";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// SECTIONS はコンポーネント内で動的に生成

export default function HelpScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const insets = useSafeAreaInsets();
  useLocale();

  const SECTIONS = [
    {
      title: t("help.sectionUsage"),
      items: [
        {
          question: t("help.q1HowToAdd"),
          answer: t("help.a1HowToAdd"),
        },
        {
          question: t("help.q2HowToGenerate"),
          answer: t("help.a2HowToGenerate"),
        },
        {
          question: t("help.q3HowToManage"),
          answer: t("help.a3HowToManage"),
        },
        {
          question: t("help.q4GuestMode"),
          answer: t("help.a4GuestMode"),
        },
      ],
    },
    {
      title: t("help.sectionFAQ"),
      items: [
        {
          question: t("help.q5FreeVsPremium"),
          answer: t("help.a5FreeVsPremium"),
        },
        {
          question: t("help.q6RecipeType"),
          answer: t("help.a6RecipeType"),
        },
        {
          question: t("help.q7MoreVariety"),
          answer: t("help.a7MoreVariety"),
        },
        {
          question: t("help.q8DeleteAccount"),
          answer: t("help.a8DeleteAccount"),
        },
        {
          question: t("help.q9DataTransfer"),
          answer: t("help.a9DataTransfer"),
        },
        {
          question: t("help.q10ResetTime"),
          answer: t("help.a10ResetTime"),
        },
        {
          question: t("help.q11SavedLimit"),
          answer: t("help.a11SavedLimit"),
        },
        {
          question: t("help.q12CancelPremium"),
          answer: t("help.a12CancelPremium"),
        },
        {
          question: t("help.q13ForgotPassword"),
          answer: t("help.a13ForgotPassword"),
        },
      ],
    },
    {
      title: t("help.sectionTroubleshooting"),
      items: [
        {
          question: t("help.q14NotRecognized"),
          answer: t("help.a14NotRecognized"),
        },
        {
          question: t("help.q15NoRecipe"),
          answer: t("help.a15NoRecipe"),
        },
        {
          question: t("help.q16LoginFailed"),
          answer: t("help.a16LoginFailed"),
        },
        {
          question: t("help.q17NoNotification"),
          answer: t("help.a17NoNotification"),
        },
        {
          question: t("help.q18ConnectionError"),
          answer: t("help.a18ConnectionError"),
        },
        {
          question: t("help.q19Allergy"),
          answer: t("help.a19Allergy"),
        },
      ],
    },
  ];

  return (
    <View
      className={`flex-1 ${
        isDark ? "bg-background-dark" : "bg-background-light"
      }`}
    >
      {/* ヘッダー */}
      <View
        className={`px-4 pb-4 border-b ${
          isDark
            ? "bg-background-dark border-white/10"
            : "bg-white border-gray-200"
        }`}
        style={{ paddingTop: insets.top + 12 }}
      >
        <View className="flex-row items-center">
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
            {t("help.title")}
          </Text>
          <View className="w-10" />
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 24,
          paddingBottom: insets.bottom + 32,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="mb-6">
          <View className="flex-row items-center gap-3 mb-3">
            <View className="w-12 h-12 rounded-full bg-primary/20 items-center justify-center">
              <MaterialCommunityIcons
                name="help-circle"
                size={28}
                color="#2bee7c"
              />
            </View>
            <View className="flex-1">
              <Text
                className={`text-xl font-bold mb-1 ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
              >
                {t("help.helpCenter")}
              </Text>
              <Text
                className={`text-sm ${
                  isDark ? "text-gray-400" : "text-gray-600"
                }`}
              >
                {t("help.helpCenterDesc")}
              </Text>
            </View>
          </View>
          <Text
            className={`text-sm leading-6 ${
              isDark ? "text-gray-400" : "text-gray-600"
            }`}
          >
            {t("help.helpIntro")}
          </Text>
        </View>

        {SECTIONS.map((section, sectionIndex) => (
          <View key={sectionIndex} className="mb-8">
            <View className="flex-row items-center gap-2 mb-4">
              <View
                className={`w-1 h-5 rounded-full ${
                  isDark ? "bg-primary" : "bg-primary"
                }`}
              />
              <Text
                className={`text-lg font-bold ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
              >
                {section.title}
              </Text>
            </View>
            {section.items.map((item, itemIndex) => (
              <View
                key={itemIndex}
                className={`mb-3 p-4 rounded-xl ${
                  isDark
                    ? "bg-white/5 border border-white/10"
                    : "bg-white border border-gray-200"
                }`}
              >
                <View className="flex-row items-start gap-3 mb-2">
                  <View className="w-6 h-6 rounded-full bg-primary/20 items-center justify-center mt-0.5">
                    <MaterialCommunityIcons
                      name="help-circle"
                      size={16}
                      color="#2bee7c"
                    />
                  </View>
                  <Text
                    className={`text-base font-semibold flex-1 ${
                      isDark ? "text-white" : "text-gray-900"
                    }`}
                  >
                    {item.question}
                  </Text>
                </View>
                <Text
                  className={`text-sm leading-6 ml-9 ${
                    isDark ? "text-gray-400" : "text-gray-600"
                  }`}
                >
                  {item.answer}
                </Text>
              </View>
            ))}
          </View>
        ))}

        {/* お問い合わせ */}
        <View
          className={`mt-4 p-5 rounded-xl ${
            isDark
              ? "bg-primary/10 border-2 border-primary/30"
              : "bg-primary/5 border-2 border-primary/20"
          }`}
        >
          <View className="flex-row items-center gap-3 mb-3">
            <View className="w-10 h-10 rounded-full bg-primary/20 items-center justify-center">
              <MaterialCommunityIcons name="email" size={20} color="#2bee7c" />
            </View>
            <Text
              className={`text-base font-semibold flex-1 ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("help.supportTitle")}
            </Text>
          </View>
          <Text
            className={`text-sm leading-6 ml-[52px] ${
              isDark ? "text-gray-400" : "text-gray-600"
            }`}
          >
            {t("help.supportDesc")}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}
