/**
 * Reset Password Screen
 * Supabase の recovery link から新しいパスワードを設定する画面
 */

import Toast from "@/components/Toast";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLocale } from "@/hooks/useLocale";
import { t } from "@/i18n";
import * as authService from "@/services/authService";
import {
  consumeLastDeepLinkUrl,
  peekLastDeepLinkUrl,
} from "@/services/deepLinkStore";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

export default function ResetPasswordScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  useLocale();

  const [recoveryUrl, setRecoveryUrl] = useState<string | null>(null);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // Toast状態
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<"success" | "error">("success");

  const isRecoveryLink = (url: string): boolean => {
    // Supabase の recovery リンクは通常 `type=recovery` を含む（hash/query どちらでも）
    return /(^|[?#&])type=recovery([&#]|$)/.test(url);
  };

  useEffect(() => {
    let mounted = true;

    const loadInitialUrl = async () => {
      try {
        // app が起動済みでディープリンクが飛んできた場合、画面マウント時には
        // getInitialURL では取得できないことがあるため、全体ストアからも拾う。
        const cached = peekLastDeepLinkUrl();
        if (mounted && cached && isRecoveryLink(cached)) {
          consumeLastDeepLinkUrl();
          setRecoveryUrl(cached);
          return;
        }

        const url = await Linking.getInitialURL();
        if (mounted && url && isRecoveryLink(url)) {
          setRecoveryUrl(url);
        }
      } catch {
        // ignore
      }
    };
    loadInitialUrl();

    const subscription = Linking.addEventListener("url", ({ url }) => {
      if (isRecoveryLink(url)) {
        setRecoveryUrl(url);
      }
    });

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  const validatePassword = (
    pwd: string
  ): { valid: boolean; message: string } => {
    if (pwd.length < 8) return { valid: false, message: t("auth.passwordRequirements") };
    if (!/[A-Z]/.test(pwd)) return { valid: false, message: t("auth.passwordRequirements") };
    if (!/[a-z]/.test(pwd)) return { valid: false, message: t("auth.passwordRequirements") };
    if (!/[0-9]/.test(pwd)) return { valid: false, message: t("auth.passwordRequirements") };
    return { valid: true, message: "" };
  };

  const handleSubmit = async () => {
    if (!recoveryUrl) {
      setToastMessage(t("auth.resetOpenFromEmail"));
      setToastType("error");
      setShowToast(true);
      return;
    }

    const pwdValidation = validatePassword(password);
    if (!pwdValidation.valid) {
      setToastMessage(pwdValidation.message);
      setToastType("error");
      setShowToast(true);
      return;
    }

    if (password !== confirmPassword) {
      setToastMessage(t("auth.passwordMismatch"));
      setToastType("error");
      setShowToast(true);
      return;
    }

    try {
      setLoading(true);
      await authService.resetPasswordFromRecoveryLink(recoveryUrl, password);

      // 安全のため一度ログアウトして、新しいパスワードでログインさせる
      try {
        await authService.signOut();
      } catch {
        // ignore
      }

      setToastMessage(t("auth.resetSuccessToast"));
      setToastType("success");
      setShowToast(true);

      setTimeout(() => {
        router.replace("/login");
      }, 900);
    } catch (error: any) {
      setToastMessage(error?.message || t("auth.resetFailed"));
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
        className={`flex-1 ${isDark ? "bg-background-dark" : "bg-background-light"}`}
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
              <MaterialCommunityIcons name="lock-reset" size={40} color="#2bee7c" />
            </View>
            <Text
              className={`text-3xl font-bold mb-2 ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("auth.resetTitle")}
            </Text>
            <Text
              className={`text-sm text-center ${
                isDark ? "text-gray-400" : "text-gray-600"
              }`}
            >
              {t("auth.resetDesc")}
            </Text>
          </View>

          {/* 新しいパスワード */}
          <View className="mb-6">
            <Text
              className={`text-sm font-medium mb-2 ${
                isDark ? "text-gray-300" : "text-gray-700"
              }`}
            >
              {t("auth.resetNewPassword")}
            </Text>
            <View
              className={`flex-row items-center rounded-lg px-4 ${
                isDark
                  ? "bg-white/10 border border-white/20"
                  : "bg-white border border-gray-300"
              }`}
            >
              <MaterialCommunityIcons
                name="lock-outline"
                size={20}
                color={isDark ? "#9ca3af" : "#6b7280"}
              />
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder={t("auth.password")}
                placeholderTextColor={isDark ? "#6b7280" : "#9ca3af"}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                className={`flex-1 py-3 px-3 ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
              />
              <TouchableOpacity onPress={() => setShowPassword((v) => !v)}>
                <MaterialCommunityIcons
                  name={showPassword ? "eye-off" : "eye"}
                  size={20}
                  color={isDark ? "#9ca3af" : "#6b7280"}
                />
              </TouchableOpacity>
            </View>
            <Text className={`mt-2 text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>
              {t("auth.passwordRequirements")}
            </Text>
          </View>

          {/* 確認 */}
          <View className="mb-6">
            <Text
              className={`text-sm font-medium mb-2 ${
                isDark ? "text-gray-300" : "text-gray-700"
              }`}
            >
              {t("auth.resetConfirmPassword")}
            </Text>
            <View
              className={`flex-row items-center rounded-lg px-4 ${
                isDark
                  ? "bg-white/10 border border-white/20"
                  : "bg-white border border-gray-300"
              }`}
            >
              <MaterialCommunityIcons
                name="lock-check-outline"
                size={20}
                color={isDark ? "#9ca3af" : "#6b7280"}
              />
              <TextInput
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder={t("auth.passwordConfirm")}
                placeholderTextColor={isDark ? "#6b7280" : "#9ca3af"}
                secureTextEntry={!showConfirmPassword}
                autoCapitalize="none"
                className={`flex-1 py-3 px-3 ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
              />
              <TouchableOpacity onPress={() => setShowConfirmPassword((v) => !v)}>
                <MaterialCommunityIcons
                  name={showConfirmPassword ? "eye-off" : "eye"}
                  size={20}
                  color={isDark ? "#9ca3af" : "#6b7280"}
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* 更新ボタン */}
          <TouchableOpacity
            onPress={handleSubmit}
            disabled={loading}
            className={`bg-primary py-4 rounded-lg items-center mb-4 ${
              loading ? "opacity-50" : ""
            }`}
          >
            <Text className="text-gray-900 font-bold text-base">
              {loading ? t("auth.resetSubmitting") : t("auth.resetSubmit")}
            </Text>
          </TouchableOpacity>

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
