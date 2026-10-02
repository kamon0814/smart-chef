/**
 * Forgot Password Screen
 * パスワードリセット画面
 */

import Toast from "@/components/Toast";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLocale } from "@/hooks/useLocale";
import { t } from "@/i18n";
import * as authService from "@/services/authService";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  useLocale();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  // Toast状態
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<"success" | "error">("success");

  /**
   * パスワードリセット依頼
   */
  const handleResetPassword = async () => {
    if (!email.trim()) {
      setToastMessage(t("auth.enterEmail"));
      setToastType("error");
      setShowToast(true);
      return;
    }

    // メールアドレス形式チェック
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setToastMessage(t("auth.invalidEmail"));
      setToastType("error");
      setShowToast(true);
      return;
    }

    try {
      setLoading(true);
      await authService.requestPasswordReset(email);

      setEmailSent(true);
      setToastMessage(t("auth.forgotEmailSentToast"));
      setToastType("success");
      setShowToast(true);
    } catch (error: any) {
      console.error("Forgot Password Error:", error);
      setToastMessage(error.message || t("auth.forgotSendFailed"));
      setToastType("error");
      setShowToast(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      className="flex-1"
    >
      <ScrollView
        className={`flex-1 ${
          isDark ? "bg-background-dark" : "bg-background-light"
        }`}
        contentContainerStyle={{ flexGrow: 1 }}
      >
        <View className="flex-1 px-6 py-12">
          {/* 戻るボタン */}
          <TouchableOpacity
            onPress={() => router.back()}
            className="mt-6 mb-6 flex-row items-center"
          >
            <MaterialCommunityIcons
              name="arrow-left"
              size={24}
              color={isDark ? "#fff" : "#111814"}
            />
            <Text
              className={`ml-2 text-base font-medium ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("common.back")}
            </Text>
          </TouchableOpacity>

          {/* アイコン */}
          <View className="items-center mb-8">
            <View
              className={`w-20 h-20 rounded-full items-center justify-center mb-4 ${
                isDark ? "bg-white/10" : "bg-gray-100"
              }`}
            >
              <MaterialCommunityIcons
                name="lock-reset"
                size={40}
                color="#2bee7c"
              />
            </View>
            <Text
              className={`text-3xl font-bold mb-2 ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("auth.forgotTitle")}
            </Text>
            <Text
              className={`text-sm text-center ${
                isDark ? "text-gray-400" : "text-gray-600"
              }`}
            >
              {emailSent ? t("auth.forgotCheckEmail") : t("auth.forgotDesc")}
            </Text>
          </View>

          {!emailSent ? (
            <>
              {/* メールアドレス */}
              <View className="mb-6">
                <Text
                className={`text-sm font-medium mb-2 ${
                  isDark ? "text-gray-300" : "text-gray-700"
                }`}
              >
                {t("auth.email")}
              </Text>
                <View
                  className={`flex-row items-center rounded-lg px-4 ${
                    isDark
                      ? "bg-white/10 border border-white/20"
                      : "bg-white border border-gray-300"
                  }`}
                >
                  <MaterialCommunityIcons
                    name="email-outline"
                    size={20}
                    color={isDark ? "#9ca3af" : "#6b7280"}
                  />
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    placeholder={t("auth.emailPlaceholder")}
                    placeholderTextColor={isDark ? "#6b7280" : "#9ca3af"}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    className={`flex-1 py-3 px-3 ${
                      isDark ? "text-white" : "text-gray-900"
                    }`}
                  />
                </View>
              </View>

              {/* 送信ボタン */}
              <TouchableOpacity
                onPress={handleResetPassword}
                disabled={loading}
                className={`bg-primary py-4 rounded-lg items-center mb-4 ${
                  loading ? "opacity-50" : ""
                }`}
              >
                <Text className="text-gray-900 font-bold text-base">
                  {loading ? t("auth.forgotSending") : t("auth.forgotSendLink")}
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              {/* メール送信完了アイコン */}
              <View className="items-center mb-6">
                <View className="w-16 h-16 rounded-full bg-primary items-center justify-center mb-4">
                  <MaterialCommunityIcons
                    name="check"
                    size={32}
                    color="#111814"
                  />
                </View>
                <Text
                  className={`text-base text-center mb-2 ${
                    isDark ? "text-gray-300" : "text-gray-700"
                  }`}
                >
                  {t("auth.forgotSentTo", { email })}
                </Text>
              </View>

              {/* メールが届かない場合 */}
              <View
                className={`p-4 rounded-lg mb-6 ${
                  isDark ? "bg-white/5" : "bg-gray-50"
                }`}
              >
                <Text
                className={`text-sm font-medium mb-2 ${
                  isDark ? "text-gray-300" : "text-gray-700"
                }`}
              >
                {t("auth.forgotNotReceived")}
              </Text>
                <Text
                className={`text-xs ${
                  isDark ? "text-gray-400" : "text-gray-600"
                }`}
              >
                  {t("auth.forgotTipSpam")}
                  {"\n"}
                  {t("auth.forgotTipAddress")}
                  {"\n"}
                  {t("auth.forgotTipWait")}
                </Text>
              </View>

              {/* 再送信ボタン */}
              <TouchableOpacity
                onPress={() => {
                  setEmailSent(false);
                  setEmail("");
                }}
                className={`py-3 rounded-lg items-center mb-4 ${
                  isDark
                    ? "bg-white/10 border border-white/20"
                    : "bg-white border border-gray-300"
                }`}
              >
                <Text
                  className={`font-semibold text-base ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("auth.forgotTryDifferent")}
                </Text>
              </TouchableOpacity>
            </>
          )}

          {/* ログインに戻る */}
          <View className="flex-row justify-center">
            <TouchableOpacity onPress={() => router.replace("/login")}>
              <Text className="text-primary text-sm font-bold">
                {t("auth.forgotBackToLogin")}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Toast通知 */}
      <Toast
        visible={showToast}
        message={toastMessage}
        type={toastType}
        duration={toastType === "success" ? 5000 : 3000}
        onHide={() => setShowToast(false)}
      />
    </KeyboardAvoidingView>
  );
}
