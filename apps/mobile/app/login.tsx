/**
 * Login Screen
 */

import { SocialSignInButtons } from "@/components/auth/SocialSignInButtons";
import Toast from "@/components/Toast";
import { useAuth } from "@/contexts/AuthContext";
import { useLocale } from "@/hooks/useLocale";
import { setI18nLocale, t } from "@/i18n";
import * as authService from "@/services/authService";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useLocalSearchParams, useRouter } from "expo-router";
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

export default function LoginScreen() {
  const router = useRouter();
  // Login screen is always light mode (regardless of OS theme).
  const isDark = false;
  const { login } = useAuth();
  const locale = useLocale();
  const params = useLocalSearchParams<{
    email?: string | string[];
    emailVerified?: string | string[];
    needsVerificationResend?: string | string[];
  }>();

  useEffect(() => {
    setI18nLocale(locale);
  }, [locale]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoginLogoLoaded, setIsLoginLogoLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isResendingVerification, setIsResendingVerification] = useState(false);
  const [showResendVerification, setShowResendVerification] = useState(false);

  // Toast状態
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<"success" | "error">("success");

  useEffect(() => {
    if (typeof params.email === "string" && params.email) {
      setEmail(params.email);
    }
  }, [params.email]);

  useEffect(() => {
    if (params.emailVerified === "1") {
      setToastMessage(t("auth.emailVerifiedSuccess"));
      setToastType("success");
      setShowToast(true);
      setShowResendVerification(false);
      return;
    }
    if (params.emailVerified === "0") {
      setToastMessage(t("auth.emailVerifiedFailed"));
      setToastType("error");
      setShowToast(true);
      setShowResendVerification(true);
    }
  }, [params.emailVerified]);

  useEffect(() => {
    if (params.needsVerificationResend === "1") {
      setShowResendVerification(true);
    }
  }, [params.needsVerificationResend]);

  const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

  const shouldSuggestVerificationResend = (message: string) => {
    const normalized = message.toLowerCase();
    return (
      normalized.includes("メールアドレスの確認") ||
      normalized.includes("確認メール") ||
      normalized.includes("email not confirmed") ||
      normalized.includes("email not verified") ||
      normalized.includes("verification")
    );
  };

  const translateLoginErrorMessage = (message: string) => {
    const normalized = message.trim().toLowerCase();

    // Supabase: wrong email/password
    if (normalized.includes("invalid login credentials")) {
      return t("auth.invalidCredentials");
    }

    return message;
  };

  const handleResendVerification = async () => {
    const normalizedEmail = email.trim();

    if (!normalizedEmail) {
      setToastMessage(t("auth.enterEmail"));
      setToastType("error");
      setShowToast(true);
      return;
    }

    if (!isValidEmail(normalizedEmail)) {
      setToastMessage(t("auth.invalidEmail"));
      setToastType("error");
      setShowToast(true);
      return;
    }

    try {
      setIsResendingVerification(true);
      await authService.resendVerificationEmail(normalizedEmail);
      setToastMessage(t("auth.verificationResent"));
      setToastType("success");
      setShowToast(true);
      setShowResendVerification(true);
    } catch (error: any) {
      const errorMessage =
        typeof error?.message === "string" && error.message
          ? error.message
          : t("auth.verificationResendFailed");
      setToastMessage(errorMessage);
      setToastType("error");
      setShowToast(true);
    } finally {
      setIsResendingVerification(false);
    }
  };

  const handleLogin = async () => {
    if (!email || !password) {
      setToastMessage(t("auth.enterEmailPassword"));
      setToastType("error");
      setShowToast(true);
      return;
    }

    try {
      setLoading(true);
      const result = await login(email, password);
      setLoading(false);

      if (!result.success) {
        // メッセージが必ず文字列になるように安全に処理
        const errorMessage =
          typeof result.message === "string" && result.message
            ? result.message
            : t("auth.loginFailed");
        if (shouldSuggestVerificationResend(errorMessage)) {
          setShowResendVerification(true);
        }
        setToastMessage(translateLoginErrorMessage(errorMessage));
        setToastType("error");
        setShowToast(true);
        return;
      }

      setToastMessage(t("auth.loginSuccess"));
      setToastType("success");
      setShowToast(true);
      setTimeout(() => {
        router.replace("/(tabs)");
      }, 1000);
    } catch (error: any) {
      // 念のため catch を追加（エラーオーバーレイを防ぐ）
      setLoading(false);
      const errorMessage =
        typeof error?.message === "string" && error.message
          ? error.message
          : t("auth.loginFailed");
      if (shouldSuggestVerificationResend(errorMessage)) {
        setShowResendVerification(true);
      }
      setToastMessage(translateLoginErrorMessage(errorMessage));
      setToastType("error");
      setShowToast(true);
    }
  };

  const handleSocialSignInSuccess = () => {
    // SocialSignInButtons側でトースト表示後に呼ばれるため、即座に遷移
    router.replace("/(tabs)");
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      className="flex-1"
    >
      <StatusBar style="dark" />
      <ScrollView
        className={`flex-1 ${
          isDark ? "bg-background-dark" : "bg-background-light"
        }`}
        contentContainerStyle={{ flexGrow: 1 }}
      >
        <View className="flex-1 px-6 py-12">
          {/* 戻るボタン：戻る先があれば back、なければタブへ（ゲストで利用続行） */}
          <TouchableOpacity
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace("/(tabs)");
              }
            }}
            className="flex-row items-center mb-6 mt-8"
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

          {/* コンテンツ */}
          <View className="flex-1 justify-center">
            {/* ロゴ */}
            <View className="items-center mb-8">
              <View className="w-44 h-44 mb-2">
                {!isLoginLogoLoaded && (
                  <ExpoImage
                    source={require("@/assets/images/login-logo-icon-preview.png")}
                    style={{ width: "100%", height: "100%" }}
                    contentFit="contain"
                    transition={0}
                    cachePolicy="memory-disk"
                  />
                )}
                <ExpoImage
                  source={require("@/assets/images/login-logo-icon-optimized.png")}
                  style={{
                    width: "100%",
                    height: "100%",
                    position: "absolute",
                    top: 0,
                    left: 0,
                  }}
                  contentFit="contain"
                  cachePolicy="memory-disk"
                  priority="high"
                  transition={100}
                  onLoad={() => setIsLoginLogoLoaded(true)}
                />
              </View>
              <Text
                className={`text-3xl font-bold ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
                style={{ fontFamily: "MPLUSRounded1c_700Bold" }}
              >
                {t("auth.appName")}
              </Text>
              <Text
                className={`text-sm mt-2 ${
                  isDark ? "text-gray-400" : "text-gray-600"
                }`}
              >
                {t("auth.appTagline")}
              </Text>
            </View>

            {/* ソーシャルログイン（Apple / Google） */}
            <SocialSignInButtons
              onSuccess={handleSocialSignInSuccess}
              forceColorScheme="light"
            />

            {/* メールアドレス */}
            <View className="mb-4">
              <Text
                className={`text-sm font-medium mb-2 ${
                  isDark ? "text-gray-300" : "text-gray-700"
                }`}
              >
                {t("auth.emailLabel")}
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

            {/* パスワード */}
            <View className="mb-6">
              <Text
                className={`text-sm font-medium mb-2 ${
                  isDark ? "text-gray-300" : "text-gray-700"
                }`}
              >
                {t("auth.passwordLabel")}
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
                  placeholder="••••••••"
                  placeholderTextColor={isDark ? "#6b7280" : "#9ca3af"}
                  secureTextEntry={!showPassword}
                  className={`flex-1 py-3 px-3 ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                >
                  <MaterialCommunityIcons
                    name={showPassword ? "eye-off" : "eye"}
                    size={20}
                    color={isDark ? "#9ca3af" : "#6b7280"}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* ログインボタン */}
            <TouchableOpacity
              onPress={handleLogin}
              disabled={loading}
              className={`bg-primary py-4 rounded-lg items-center mb-4 ${
                loading ? "opacity-50" : ""
              }`}
            >
              <Text className="text-gray-900 font-bold text-base">
                {loading ? t("auth.loggingIn") : t("common.login")}
              </Text>
            </TouchableOpacity>

            {/* パスワードを忘れた */}
            <TouchableOpacity
              onPress={() => router.replace("/forgot-password")}
              className="items-center mb-6 py-2"
              activeOpacity={0.7}
            >
              <Text
                className={`text-sm font-semibold ${
                  isDark ? "text-white" : "text-gray-800"
                }`}
              >
                {t("auth.forgotPassword")}
              </Text>
            </TouchableOpacity>

            {showResendVerification && (
              <TouchableOpacity
                onPress={handleResendVerification}
                disabled={loading || isResendingVerification}
                className={`items-center mb-6 py-2 ${
                  loading || isResendingVerification ? "opacity-50" : ""
                }`}
                activeOpacity={0.7}
              >
                <Text className="text-primary text-sm font-bold">
                  {isResendingVerification
                    ? t("auth.verificationResending")
                    : t("auth.resendVerificationEmail")}
                </Text>
              </TouchableOpacity>
            )}

            {/* アカウント作成 */}
            <View className="flex-row justify-center items-center flex-wrap">
              <Text
                className={`text-sm ${
                  isDark ? "text-gray-400" : "text-gray-600"
                }`}
              >
                {t("auth.noAccount")}{" "}
              </Text>
              <TouchableOpacity
                onPress={() => router.replace("/register")}
                className="py-2"
                activeOpacity={0.7}
              >
                <Text
                  className={`text-sm font-bold underline ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("common.register")}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Toast通知 */}
      <Toast
        visible={showToast}
        message={toastMessage}
        type={toastType}
        duration={3000}
        onHide={() => setShowToast(false)}
      />
    </KeyboardAvoidingView>
  );
}
