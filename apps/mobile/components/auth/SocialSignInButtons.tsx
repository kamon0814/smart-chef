/**
 * Social Sign In Buttons Component
 */

import Toast from "@/components/Toast";
import { useAuth } from "@/contexts/AuthContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLocale } from "@/hooks/useLocale";
import { t } from "@/i18n";
import * as authService from "@/services/authService";
import { RateLimitError } from "@/utils/errors";
import { logger } from "@/utils/logger";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import Constants from "expo-constants";
import React, { useEffect, useState } from "react";
import { Platform, Text, TouchableOpacity, View } from "react-native";

interface SocialSignInButtonsProps {
  onSuccess?: (user: any) => void;
  onError?: (error: Error) => void;
  forceColorScheme?: "light" | "dark";
}

export function SocialSignInButtons({
  onSuccess,
  onError,
  forceColorScheme,
}: SocialSignInButtonsProps) {
  const appColorScheme = useColorScheme();
  const colorScheme = forceColorScheme ?? appColorScheme;
  const isDark = colorScheme === "dark";
  const { loginWithGoogle, loginWithApple } = useAuth();
  useLocale();
  const [isAppleAvailable, setIsAppleAvailable] = useState(false);
  const [loading, setLoading] = useState<"google" | "apple" | null>(null);

  // Toast状態
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<"success" | "error" | "info">(
    "info"
  );

  // Expo Go か Development Build かを判定（Expo 公式の実行環境のみで判定）
  // ※ plugins の有無で判定すると開発ビルドで誤検知するため使用しない
  const isExpoGo =
    Constants.executionEnvironment === "storeClient" ||
    Constants.appOwnership === "expo";

  useEffect(() => {
    // Apple Sign In: iOS のときのみ利用可能性をチェック（Expo Go では常に false）
    if (Platform.OS === "ios" && !isExpoGo) {
      authService.isAppleSignInAvailable().then(setIsAppleAvailable);
    }

    // Google Sign In の設定（Expo Go ではスキップ）
    if (!isExpoGo) {
      authService.configureGoogleSignIn();
    }
  }, [isExpoGo]);

  const handleGoogleSignIn = async () => {
    // Expo Goでは実行しない
    if (isExpoGo) {
      setToastMessage(t("social.expoGoGoogleUnavailable"));
      setToastType("info");
      setShowToast(true);
      return;
    }

    try {
      setLoading("google");
      // loginWithGoogleを呼び出すと、AuthContextのuser状態が更新され、ユーザー情報が返される
      const loggedInUser = await loginWithGoogle();

      // 有効なユーザー（id あり）が返ってきた場合のみ成功扱いにする（未認証時の no-op 等を弾く）
      if (!loggedInUser?.id) {
        setToastMessage(
          t("social.googleLoginRetry")
        );
        setToastType("error");
        setShowToast(true);
        onError?.(new Error(t("social.userInfoMissing")));
        return;
      }

      // ユーザー名を取得（ログイン結果 > "ユーザー"の順でフォールバック）
      const userName = loggedInUser.name?.trim() || t("auth.userFallback");

      setToastMessage(t("social.userWelcome", { name: userName }));
      setToastType("success");
      setShowToast(true);

      // トーストを表示してから画面遷移（認証状態が確実に更新されるまで待つ）
      setTimeout(() => {
        onSuccess?.(loggedInUser);
      }, 1500);
    } catch (error: any) {
      logger.warn("Google Sign In Error:", error);
      // レート制限エラーの場合は特別な処理
      if (error instanceof RateLimitError) {
        setToastMessage(error.message);
        setToastType("error");
        setShowToast(true);
        onError?.(error);
        return;
      }
      // エラーメッセージを取得（既にユーザーフレンドリーな形式）
      const fallback = t("social.googleLoginFailed");
      const message = error?.message || fallback;
      setToastMessage(message);
      setToastType("error");
      setShowToast(true);
      onError?.(error);
    } finally {
      setLoading(null);
    }
  };

  const handleAppleSignIn = async () => {
    // Expo Goでは実行しない
    if (isExpoGo) {
      setToastMessage(t("social.expoGoAppleUnavailable"));
      setToastType("info");
      setShowToast(true);
      return;
    }

    try {
      setLoading("apple");
      // loginWithAppleを呼び出すと、AuthContextのuser状態が更新され、ユーザー情報が返される
      const loggedInUser = await loginWithApple();

      // 有効なユーザー（id あり）が返ってきた場合のみ成功扱いにする（未認証時の no-op 等を弾く）
      if (!loggedInUser?.id) {
        setToastMessage(
          t("social.appleLoginRetry")
        );
        setToastType("error");
        setShowToast(true);
        onError?.(new Error(t("social.userInfoMissing")));
        return;
      }

      // ユーザー名を取得（ログイン結果 > "ユーザー"の順でフォールバック）
      const userName = loggedInUser.name?.trim() || t("auth.userFallback");

      setToastMessage(t("social.userWelcome", { name: userName }));
      setToastType("success");
      setShowToast(true);

      // トーストを表示してから画面遷移（認証状態が確実に更新されるまで待つ）
      setTimeout(() => {
        onSuccess?.(loggedInUser);
      }, 1500);
    } catch (error: any) {
      // キャンセル時はエラーを表示しない
      if (error.message === "Apple Sign Inがキャンセルされました") {
        return;
      }
      logger.warn("Apple Sign In Error:", error);
      // レート制限エラーの場合は特別な処理
      if (error instanceof RateLimitError) {
        setToastMessage(error.message);
        setToastType("error");
        setShowToast(true);
        onError?.(error);
        return;
      }
      // エラーメッセージを取得（既にユーザーフレンドリーな形式）
      const fallback = t("social.appleLoginFailed");
      const message = error?.message || fallback;
      setToastMessage(message);
      setToastType("error");
      setShowToast(true);
      onError?.(error);
    } finally {
      setLoading(null);
    }
  };

  return (
    <View className="w-full gap-3">
      {/* Expo Go 警告（Expo Goの場合のみ表示） */}
      {isExpoGo && (
        <View
          className={`p-3 rounded-lg mb-2 ${
            isDark
              ? "bg-yellow-500/10 border border-yellow-500/20"
              : "bg-yellow-50 border border-yellow-200"
          }`}
        >
          <View className="flex-row items-center gap-2 mb-1">
            <MaterialCommunityIcons
              name="information"
              size={16}
              color="#eab308"
            />
            <Text
              className={`text-xs font-bold ${
                isDark ? "text-yellow-400" : "text-yellow-700"
              }`}
            >
              {t("social.expoGoLimitTitle")}
            </Text>
          </View>
          <Text
            className={`text-xs ${
              isDark ? "text-yellow-300" : "text-yellow-600"
            }`}
          >
            {t("social.expoGoLimitDesc")}
          </Text>
        </View>
      )}

      {/* Google Sign In ボタン */}
      <TouchableOpacity
        onPress={handleGoogleSignIn}
        disabled={loading !== null}
        activeOpacity={isExpoGo ? 1 : 0.7}
        className={`flex-row items-center justify-center gap-3 py-3 px-4 rounded-lg border ${
          isDark ? "bg-white border-white" : "bg-white border-gray-300"
        } ${loading === "google" ? "opacity-50" : ""} ${
          isExpoGo ? "opacity-60" : ""
        }`}
      >
        <MaterialCommunityIcons name="google" size={24} color="#4285F4" />
        <Text className="text-gray-900 font-semibold text-base">
          {loading === "google"
            ? t("social.connecting")
            : isExpoGo
            ? t("social.googleContinueDisabled")
            : t("social.googleContinue")}
        </Text>
      </TouchableOpacity>

      {/* Apple Sign In ボタン（iOS では常に表示。Expo Go/シミュレータでは無効） */}
      {Platform.OS === "ios" && (
        <TouchableOpacity
          onPress={handleAppleSignIn}
          disabled={loading !== null || !isAppleAvailable || isExpoGo}
          activeOpacity={isAppleAvailable && !isExpoGo ? 0.7 : 1}
          className={`flex-row items-center justify-center gap-3 py-3 px-4 rounded-lg ${
            isDark ? "bg-white" : "bg-black"
          } ${
            loading === "apple" || !isAppleAvailable || isExpoGo
              ? "opacity-60"
              : ""
          }`}
        >
          <MaterialCommunityIcons
            name="apple"
            size={24}
            color={isDark ? "#000" : "#fff"}
          />
          <Text
            className={`font-semibold text-base ${
              isDark ? "text-black" : "text-white"
            }`}
          >
            {loading === "apple"
              ? t("social.connecting")
              : !isAppleAvailable || isExpoGo
              ? t("social.appleContinueDisabled")
              : t("social.appleContinue")}
          </Text>
        </TouchableOpacity>
      )}

      {/* 区切り線 */}
      <View className="flex-row items-center gap-3 my-2">
        <View
          className={`flex-1 h-px ${isDark ? "bg-gray-700" : "bg-gray-300"}`}
        />
        <Text
          className={`text-sm ${isDark ? "text-gray-400" : "text-gray-600"}`}
        >
          {t("social.or")}
        </Text>
        <View
          className={`flex-1 h-px ${isDark ? "bg-gray-700" : "bg-gray-300"}`}
        />
      </View>

      {/* Toast通知 */}
      <Toast
        visible={showToast}
        message={toastMessage}
        type={toastType}
        duration={toastType === "info" ? 5000 : 3000}
        onHide={() => setShowToast(false)}
      />
    </View>
  );
}
