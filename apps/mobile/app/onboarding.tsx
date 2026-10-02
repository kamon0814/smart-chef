/**
 * オンボーディング画面（stitchデザイン準拠）
 */

import { SocialSignInButtons } from "@/components/auth/SocialSignInButtons";
import Toast from "@/components/Toast";
import { useAuth } from "@/contexts/AuthContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLocale } from "@/hooks/useLocale";
import { t } from "@/i18n";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  FlatList,
  KeyboardAvoidingView,
  ListRenderItem,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

type Slide = {
  id: string;
  type: "feature" | "completion";
  icon?: string;
  subIcon?: string;
  sparkles?: boolean;
  title: string;
  description: string;
  imageUrl?: string;
};

interface OnboardingScreenProps {
  onComplete: () => void;
}

export default function OnboardingScreen({
  onComplete,
}: OnboardingScreenProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { login } = useAuth();
  useLocale();
  const flatListRef = useRef<FlatList>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showLogin, setShowLogin] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<"success" | "error">("success");
  const [isLoginLogoLoaded, setIsLoginLogoLoaded] = useState(false);

  const slides = useMemo<Slide[]>(
    () => [
      {
        id: "1",
        type: "feature",
        icon: "fridge-outline",
        subIcon: "camera",
        title: t("onboarding.slide1Title"),
        description: t("onboarding.slide1Desc"),
      },
      {
        id: "2",
        type: "feature",
        icon: "chef-hat",
        sparkles: true,
        title: t("onboarding.slide2Title"),
        description: t("onboarding.slide2Desc"),
      },
      {
        id: "3",
        type: "completion",
        title: t("onboarding.slide3Title"),
        description: t("onboarding.slide3Desc"),
        // Unsplash: フリー素材（商用利用可、クレジット不要）
        imageUrl:
          "https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=800&q=80&auto=format&fit=crop",
      },
    ],
    []
  );

  // アニメーション用の値
  const floatingAnim = useRef(new Animated.Value(0)).current;
  const sparkle1Anim = useRef(new Animated.Value(0)).current;
  const sparkle2Anim = useRef(new Animated.Value(0)).current;
  const sparkle3Anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // フローティングアニメーション
    Animated.loop(
      Animated.sequence([
        Animated.timing(floatingAnim, {
          toValue: 1,
          duration: 3000,
          useNativeDriver: true,
        }),
        Animated.timing(floatingAnim, {
          toValue: 0,
          duration: 3000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // スパークルアニメーション
    const createSparkleAnim = (animValue: Animated.Value, delay: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(animValue, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(animValue, {
            toValue: 0,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      );
    };

    createSparkleAnim(sparkle1Anim, 200).start();
    createSparkleAnim(sparkle2Anim, 800).start();
    createSparkleAnim(sparkle3Anim, 1400).start();
  }, [floatingAnim, sparkle1Anim, sparkle2Anim, sparkle3Anim]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    setCurrentIndex(index);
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
        const errorMessage =
          typeof result.message === "string" && result.message
            ? result.message
            : t("auth.loginFailed");
        setToastMessage(errorMessage);
        setToastType("error");
        setShowToast(true);
        return;
      }

      setToastMessage(t("auth.loginSuccess"));
      setToastType("success");
      setShowToast(true);
      setTimeout(() => {
        onComplete();
      }, 1000);
    } catch (error: any) {
      setLoading(false);
      const errorMessage =
        typeof error?.message === "string" && error.message
          ? error.message
          : t("auth.loginFailed");
      setToastMessage(errorMessage);
      setToastType("error");
      setShowToast(true);
    }
  };

  const handleSocialSignInSuccess = () => {
    onComplete();
  };

  const renderItem: ListRenderItem<Slide> = ({ item }) => {
    if (item.type === "completion") {
      // 完了画面
      return (
        <View
          style={{ width: SCREEN_WIDTH }}
          className="flex-1 px-8 justify-center items-center"
        >
          {/* ページインジケーター */}
          <View className="flex-row justify-center items-center gap-2 mb-10">
            {slides.map((_, index) => (
              <View
                key={index}
                className="rounded-full"
                style={{
                  width: index === slides.length - 1 ? 24 : 8,
                  height: 8,
                  backgroundColor:
                    index === slides.length - 1
                      ? "#22c55e"
                      : isDark
                      ? "rgba(255,255,255,0.3)"
                      : "#E2E8F0",
                }}
              />
            ))}
          </View>

          {/* 画像 */}
          <View
            className="relative mb-10 overflow-hidden rounded-[2.5rem]"
            style={{
              width: Math.min(SCREEN_WIDTH - 64, 320),
              height: Math.min(SCREEN_WIDTH - 64, 320) * (5 / 4),
            }}
          >
            <ExpoImage
              source={{ uri: item.imageUrl }}
              style={{ width: "100%", height: "100%" }}
              contentFit="cover"
              recyclingKey={item.imageUrl}
            />
            {/* 100% USE UP バッジ */}
            <View className="absolute top-6 right-6 bg-white/90 px-4 py-2 rounded-2xl flex-row items-center gap-2">
              <MaterialCommunityIcons
                name="check-circle"
                size={16}
                color="#22c55e"
              />
              <Text className="text-xs font-bold text-gray-900">
                100% USE UP
              </Text>
            </View>
          </View>

          {/* テキスト */}
          <View className="text-center space-y-4">
            <Text
              className="text-2xl font-bold tracking-tight text-center leading-tight"
              style={{
                color: isDark ? "#fff" : "#111814",
                fontFamily: "MPLUSRounded1c_700Bold",
              }}
            >
              {item.title}
            </Text>
            <Text
              className="text-lg font-medium text-center leading-relaxed px-4"
              style={{
                color: isDark ? "#9ca3af" : "#6b7280",
              }}
            >
              {item.description}
            </Text>
          </View>
        </View>
      );
    }

    // 機能紹介スライド
    return (
      <View
        style={{ width: SCREEN_WIDTH }}
        className="flex-1 px-8 justify-center items-center"
      >
        {/* アイコンエリア */}
        <View className="relative w-full max-w-[280px] aspect-square mb-12 items-center justify-center">
          {/* 背景の円形エフェクト */}
          <View
            className="absolute inset-0 rounded-full"
            style={{
              backgroundColor: isDark
                ? "rgba(34, 197, 94, 0.05)"
                : "rgba(34, 197, 94, 0.1)",
              transform: [{ scale: 1.1 }],
            }}
          />
          <View
            className="absolute inset-0 rounded-full"
            style={{
              backgroundColor: isDark
                ? "rgba(34, 197, 94, 0.1)"
                : "rgba(34, 197, 94, 0.2)",
              transform: [{ scale: 0.9 }],
            }}
          />

          {/* メインアイコン */}
          <Animated.View
            className="z-10 bg-white dark:bg-slate-800 p-8 rounded-[3rem]"
            style={{
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.05,
              shadowRadius: 20,
              elevation: 5,
              borderWidth: 1,
              borderColor: isDark
                ? "rgba(255,255,255,0.1)"
                : "rgba(0,0,0,0.05)",
              transform: [
                {
                  translateY: floatingAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -15],
                  }),
                },
              ],
            }}
          >
            <MaterialCommunityIcons
              name={item.icon as any}
              size={100}
              color="#22c55e"
            />
          </Animated.View>

          {/* サブアイコン（食材管理スライドのみ） */}
          {item.subIcon && (
            <View className="absolute -bottom-2 -right-2 bg-white dark:bg-slate-800 p-2 rounded-2xl">
              <MaterialCommunityIcons
                name={item.subIcon as any}
                size={36}
                color="#22c55e"
              />
            </View>
          )}

          {/* スパークル（AIレシピ提案スライドのみ） */}
          {item.sparkles && (
            <>
              <Animated.View
                className="absolute -top-4 -right-4 bg-yellow-400 p-3 rounded-full"
                style={{
                  opacity: sparkle1Anim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.3, 1],
                  }),
                  transform: [
                    {
                      scale: sparkle1Anim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [1, 1.2],
                      }),
                    },
                  ],
                }}
              >
                <MaterialCommunityIcons
                  name="auto-fix"
                  size={24}
                  color="#fff"
                />
              </Animated.View>
              <Animated.View
                className="absolute top-1/2 -left-8 bg-blue-400 p-2 rounded-full"
                style={{
                  opacity: sparkle2Anim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.3, 1],
                  }),
                  transform: [
                    {
                      scale: sparkle2Anim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [1, 1.2],
                      }),
                    },
                  ],
                }}
              >
                <MaterialCommunityIcons
                  name="lightbulb"
                  size={20}
                  color="#fff"
                />
              </Animated.View>
              <Animated.View
                className="absolute -bottom-2 right-12 bg-pink-400 p-2 rounded-full"
                style={{
                  opacity: sparkle3Anim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.3, 1],
                  }),
                  transform: [
                    {
                      scale: sparkle3Anim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [1, 1.2],
                      }),
                    },
                  ],
                }}
              >
                <MaterialCommunityIcons name="heart" size={16} color="#fff" />
              </Animated.View>
            </>
          )}
        </View>

        {/* テキスト */}
        <View className="space-y-4 mb-12">
          <Text
            className="text-2xl font-bold leading-tight tracking-tight text-center px-4"
            style={{
              color: isDark ? "#fff" : "#111814",
              fontFamily: "MPLUSRounded1c_700Bold",
            }}
          >
            {item.title}
          </Text>
          <Text
            className="text-lg font-medium leading-relaxed text-center px-6"
            style={{
              color: isDark ? "#9ca3af" : "#6b7280",
            }}
          >
            {item.description}
          </Text>
        </View>
      </View>
    );
  };

  const isLastSlide = currentIndex === slides.length - 1;

  // ログイン画面を表示
  if (showLogin) {
    return (
      <View
        className="flex-1"
        style={{ backgroundColor: isDark ? "#102218" : "#C8E9D0" }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1"
        >
          <View className="flex-1 px-6 py-12">
            {/* 戻るボタン */}
            <TouchableOpacity
              onPress={() => setShowLogin(false)}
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
              {/* ロゴ（通常ログイン画面と同じ画像） */}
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

              {/* ソーシャルログイン */}
              <SocialSignInButtons onSuccess={handleSocialSignInSuccess} />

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
              <View className="mb-6">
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
                {loading ? (
                  <ActivityIndicator size="small" color="#111814" />
                ) : (
                  <Text className="text-gray-900 font-bold text-base">
                    {t("common.login")}
                  </Text>
                )}
              </TouchableOpacity>

              {/* パスワードを忘れた */}
              <TouchableOpacity
                onPress={() => {
                  onComplete();
                  setTimeout(() => router.push("/forgot-password"), 0);
                }}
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

              {/* アカウント作成 */}
              <View className="flex-row justify-center items-center flex-wrap mb-4">
                <Text
                className={`text-sm ${
                  isDark ? "text-gray-400" : "text-gray-600"
                }`}
              >
                {t("auth.noAccount")}{" "}
              </Text>
                <TouchableOpacity
                  onPress={() => {
                    onComplete();
                    setTimeout(() => router.push("/register"), 0);
                  }}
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

              {/* ゲストで続行 */}
              <TouchableOpacity
                onPress={onComplete}
                className="items-center mt-4"
              >
                <Text
                className={`text-sm ${
                  isDark ? "text-gray-400" : "text-gray-600"
                }`}
              >
                {t("auth.guestContinue")}
              </Text>
            </TouchableOpacity>
            </View>
          </View>

          {/* Toast通知 */}
          <Toast
            visible={showToast}
            message={toastMessage}
            type={toastType}
            duration={3000}
            onHide={() => setShowToast(false)}
          />
        </KeyboardAvoidingView>
      </View>
    );
  }

  return (
    <View
      className="flex-1"
      style={{
        backgroundColor: isDark ? "#0F172A" : "#C8E9D0",
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
      }}
    >
      {/* 背景のグラデーションエフェクト */}
      <View className="absolute inset-0 pointer-events-none">
        <View
          className="absolute rounded-full"
          style={{
            top: "-20%",
            left: "-10%",
            width: "60%",
            height: "40%",
            backgroundColor: isDark
              ? "rgba(34, 197, 94, 0.1)"
              : "rgba(34, 197, 94, 0.3)",
            opacity: 0.3,
          }}
        />
        <View
          className="absolute rounded-full"
          style={{
            top: "40%",
            right: "-10%",
            width: "50%",
            height: "50%",
            backgroundColor: isDark
              ? "rgba(34, 197, 94, 0.1)"
              : "rgba(34, 197, 94, 0.3)",
            opacity: 0.3,
          }}
        />
      </View>

      <FlatList
        ref={flatListRef}
        data={slides}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
      />

      {/* ページインジケーター（完了画面以外） */}
      {!isLastSlide && (
        <View className="flex-row justify-center items-center gap-2 mb-6">
          {slides.map((_, index) => (
            <View
              key={index}
              className="rounded-full"
              style={{
                width: currentIndex === index ? 24 : 8,
                height: 8,
                backgroundColor:
                  currentIndex === index
                    ? "#22c55e"
                    : isDark
                    ? "rgba(255,255,255,0.3)"
                    : "#E2E8F0",
              }}
            />
          ))}
        </View>
      )}

      {/* CTA */}
      <View className="px-8 pb-8">
        <TouchableOpacity
          onPress={() => {
            if (isLastSlide) {
              setShowLogin(true);
            } else {
              flatListRef.current?.scrollToIndex({
                index: currentIndex + 1,
                animated: true,
              });
            }
          }}
          className="py-5 rounded-2xl items-center active:opacity-90"
          style={{
            backgroundColor: "#22c55e",
            shadowColor: "#22c55e",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.25,
            shadowRadius: 12,
            elevation: 8,
          }}
        >
          <View className="flex-row items-center gap-2">
            <Text
              className="text-lg font-bold"
              style={{
                color: "#fff",
                fontFamily: "MPLUSRounded1c_700Bold",
              }}
            >
              {isLastSlide ? t("onboarding.start") : t("common.next")}
            </Text>
            {isLastSlide && (
              <MaterialCommunityIcons
                name="arrow-right"
                size={20}
                color="#fff"
              />
            )}
          </View>
        </TouchableOpacity>

        {/* スキップボタン（完了画面以外） */}
        {!isLastSlide && (
          <TouchableOpacity
            onPress={() => setShowLogin(true)}
            className="py-3 mt-3 items-center"
          >
            <Text
              className="text-sm font-medium"
              style={{ color: isDark ? "#9ca3af" : "#6b7280" }}
            >
              {t("common.skip")}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* iOSホームインジケーター */}
      <View className="h-8 flex justify-center items-center pb-2">
        <View
          className="rounded-full"
          style={{
            width: 128,
            height: 6,
            backgroundColor: isDark
              ? "rgba(255,255,255,0.3)"
              : "rgba(0,0,0,0.15)",
          }}
        />
      </View>
    </View>
  );
}
