/**
 * Register Screen
 * 新規登録画面
 */

import { SocialSignInButtons } from "@/components/auth/SocialSignInButtons";
import Toast from "@/components/Toast";
import { useAuth } from "@/contexts/AuthContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLocale } from "@/hooks/useLocale";
import { t } from "@/i18n";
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

export default function RegisterScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const { register: registerUser } = useAuth();
  useLocale();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [loading, setLoading] = useState(false);

  // Toast状態
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<"success" | "error">("success");

  /**
   * パスワード強度チェック
   */
  const validatePassword = (
    pwd: string
  ): { valid: boolean; message: string } => {
    if (pwd.length < 8) {
      return {
        valid: false,
        message: t("auth.passwordRequirements"),
      };
    }
    if (!/[A-Z]/.test(pwd)) {
      return {
        valid: false,
        message: t("auth.passwordRequirements"),
      };
    }
    if (!/[a-z]/.test(pwd)) {
      return {
        valid: false,
        message: t("auth.passwordRequirements"),
      };
    }
    if (!/[0-9]/.test(pwd)) {
      return {
        valid: false,
        message: t("auth.passwordRequirements"),
      };
    }
    return { valid: true, message: "" };
  };

  /**
   * 新規登録処理
   */
  const handleRegister = async () => {
    // バリデーション
    if (!name.trim()) {
      setToastMessage(t("auth.enterName"));
      setToastType("error");
      setShowToast(true);
      return;
    }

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

    // パスワード強度チェック
    const passwordValidation = validatePassword(password);
    if (!passwordValidation.valid) {
      setToastMessage(passwordValidation.message);
      setToastType("error");
      setShowToast(true);
      return;
    }

    // パスワード一致チェック
    if (password !== confirmPassword) {
      setToastMessage(t("auth.passwordMismatch"));
      setToastType("error");
      setShowToast(true);
      return;
    }

    // 利用規約同意チェック
    if (!agreedToTerms) {
      setToastMessage(t("auth.agreeTerms"));
      setToastType("error");
      setShowToast(true);
      return;
    }

    setLoading(true);
    const result = await registerUser(email, password, name);
    setLoading(false);

    if (!result.success) {
      setToastMessage(result.message);
      setToastType("error");
      setShowToast(true);
      return;
    }

    // Supabase 側で「確認メール」をOFFにしている場合は即ログイン扱い
    if (result.message === "registered_and_signed_in") {
      setToastMessage(t("auth.registerSuccess"));
      setToastType("success");
      setShowToast(true);
      setTimeout(() => {
        router.replace("/(tabs)");
      }, 900);
      return;
    }

    setToastMessage(
      result.message === "verification_email_send_failed"
        ? t("auth.verificationEmailSendFailed")
        : t("auth.verificationEmailSent")
    );
    setToastType("success");
    setShowToast(true);
    setTimeout(() => {
      const loginParams: Record<string, string> = { email: email.trim() };
      if (result.message === "verification_email_send_failed") {
        loginParams.needsVerificationResend = "1";
      }
      router.replace({
        pathname: "/login",
        params: loginParams,
      });
    }, 1200);
  };

  const handleSocialSignInSuccess = () => {
    router.replace("/(tabs)");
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

          {/* ヘッダー */}
          <View className="mb-8">
            <Text
              className={`text-3xl font-bold mb-2 ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("auth.registerTitle")}
            </Text>
            <Text
              className={`text-sm ${
                isDark ? "text-gray-400" : "text-gray-600"
              }`}
            >
              <Text style={{ fontFamily: "MPLUSRounded1c_700Bold" }}>
                {t("auth.appName")}
              </Text>
              {t("auth.startWithAppName")}
            </Text>
          </View>

          {/* ソーシャルログイン（Apple / Google） */}
          <SocialSignInButtons onSuccess={handleSocialSignInSuccess} />

          {/* 名前 */}
          <View className="mb-4">
            <Text
              className={`text-sm font-medium mb-2 ${
                isDark ? "text-gray-300" : "text-gray-700"
              }`}
            >
              {t("auth.name")}
            </Text>
            <View
              className={`flex-row items-center rounded-lg px-4 ${
                isDark
                  ? "bg-white/10 border border-white/20"
                  : "bg-white border border-gray-300"
              }`}
            >
              <MaterialCommunityIcons
                name="account-outline"
                size={20}
                color={isDark ? "#9ca3af" : "#6b7280"}
              />
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder={t("auth.namePlaceholder")}
                placeholderTextColor={isDark ? "#6b7280" : "#9ca3af"}
                autoCapitalize="words"
                className={`flex-1 py-3 px-3 ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
              />
            </View>
          </View>

          {/* メールアドレス */}
          <View className="mb-4">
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

          {/* パスワード */}
          <View className="mb-4">
            <Text
              className={`text-sm font-medium mb-2 ${
                isDark ? "text-gray-300" : "text-gray-700"
              }`}
            >
              {t("auth.password")}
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
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                <MaterialCommunityIcons
                  name={showPassword ? "eye-off" : "eye"}
                  size={20}
                  color={isDark ? "#9ca3af" : "#6b7280"}
                />
              </TouchableOpacity>
            </View>
            <Text
              className={`text-xs mt-1 ${
                isDark ? "text-gray-500" : "text-gray-500"
              }`}
            >
              {t("auth.passwordRequirements")}
            </Text>
          </View>

          {/* パスワード確認 */}
          <View className="mb-6">
            <Text
              className={`text-sm font-medium mb-2 ${
                isDark ? "text-gray-300" : "text-gray-700"
              }`}
            >
              {t("auth.passwordConfirm")}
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
                placeholder="••••••••"
                placeholderTextColor={isDark ? "#6b7280" : "#9ca3af"}
                secureTextEntry={!showConfirmPassword}
                className={`flex-1 py-3 px-3 ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
              />
              <TouchableOpacity
                onPress={() => setShowConfirmPassword(!showConfirmPassword)}
              >
                <MaterialCommunityIcons
                  name={showConfirmPassword ? "eye-off" : "eye"}
                  size={20}
                  color={isDark ? "#9ca3af" : "#6b7280"}
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* 利用規約同意 */}
          <TouchableOpacity
            onPress={() => setAgreedToTerms(!agreedToTerms)}
            className="flex-row items-center mb-6"
          >
            <View
              className={`w-5 h-5 rounded border-2 items-center justify-center mr-3 ${
                agreedToTerms
                  ? "bg-primary border-primary"
                  : isDark
                  ? "border-gray-500"
                  : "border-gray-400"
              }`}
            >
              {agreedToTerms && (
                <MaterialCommunityIcons
                  name="check"
                  size={16}
                  color="#111814"
                />
              )}
            </View>
            <Text
              className={`text-sm flex-1 ${
                isDark ? "text-gray-300" : "text-gray-700"
              }`}
            >
              {t("auth.agreeTermsPrefix")}
              <Text
                className="text-primary font-medium"
                onPress={(e) => {
                  e.stopPropagation();
                  router.push("/terms");
                }}
              >
                {t("auth.terms")}
              </Text>
              {t("auth.agreeTermsAnd")}
              <Text
                className="text-primary font-medium"
                onPress={(e) => {
                  e.stopPropagation();
                  router.push("/privacy-policy");
                }}
              >
                {t("auth.privacyPolicy")}
              </Text>
              {t("auth.agreeTermsSuffix")}
            </Text>
          </TouchableOpacity>

          {/* 登録ボタン */}
          <TouchableOpacity
            onPress={handleRegister}
            disabled={loading}
            className={`bg-primary py-4 rounded-lg items-center mb-4 ${
              loading ? "opacity-50" : ""
            }`}
            >
              <Text className="text-gray-900 font-bold text-base">
                {loading ? t("auth.registering") : t("common.register")}
              </Text>
            </TouchableOpacity>

          {/* ログインリンク */}
          <View className="flex-row justify-center">
            <Text
              className={`text-sm ${
                isDark ? "text-gray-400" : "text-gray-600"
              }`}
            >
              {t("auth.alreadyHaveAccount")}{" "}
            </Text>
            <TouchableOpacity onPress={() => router.replace("/login")}>
              <Text className="text-primary text-sm font-bold">
                {t("common.login")}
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
        duration={3000}
        onHide={() => setShowToast(false)}
      />
    </KeyboardAvoidingView>
  );
}
