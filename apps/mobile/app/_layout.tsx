/** アプリ全体の Provider、起動時の準備、オンボーディングと画面スタックを構成する。 */
import {
  MPLUSRounded1c_700Bold,
  useFonts,
} from "@expo-google-fonts/m-plus-rounded-1c";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Asset } from "expo-asset";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { Stack, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "react-native-reanimated";
import "../global.css";

import SplashScreen from "@/components/SplashScreen";
import { AuthProvider } from "@/contexts/AuthContext";
import { FridgeProvider } from "@/contexts/FridgeContext";
import { PremiumProvider } from "@/contexts/PremiumContext";
import { RewardAdProvider } from "@/contexts/RewardAdContext";
import { ShoppingProvider } from "@/contexts/ShoppingContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLocale } from "@/hooks/useLocale";
import { setI18nLocale } from "@/i18n";
import { setLastDeepLinkUrl } from "@/services/deepLinkStore";
import * as notificationService from "@/services/notificationService";
import { initializeReviewPromptState } from "@/services/reviewPromptService";
import * as Linking from "expo-linking";
import { useEffect, useState } from "react";
import OnboardingScreen from "./onboarding";

export const unstable_settings = {
  anchor: "(tabs)",
};

const ONBOARDING_STORAGE_KEY = "@smart_chef:onboarding_done";

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const router = useRouter();
  const locale = useLocale();

  const [fontsLoaded] = useFonts({ MPLUSRounded1c_700Bold });
  const [isReady, setIsReady] = useState(false);
  const [criticalAssetsLoaded, setCriticalAssetsLoaded] = useState(false);
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(true); // デフォルトtrueでフラッシュを防ぐ
  const [splashAnimationComplete, setSplashAnimationComplete] = useState(false);

  // オンボーディング状態を確認
  useEffect(() => {
    const checkOnboarding = async () => {
      try {
        const value = await AsyncStorage.getItem(ONBOARDING_STORAGE_KEY);
        setHasSeenOnboarding(value === "true");
      } catch (error) {
        console.error("Failed to check onboarding status:", error);
        setHasSeenOnboarding(true); // エラー時はスキップ
      } finally {
        setIsReady(true);
      }
    };

    checkOnboarding();
  }, [router]);

  useEffect(() => {
    setI18nLocale(locale);
  }, [locale]);

  useEffect(() => {
    void initializeReviewPromptState();
  }, []);

  // Deep link URL を常に捕捉（expo-router が先に遷移しても画面側で参照できるように）
  useEffect(() => {
    let mounted = true;

    const loadInitial = async () => {
      try {
        const url = await Linking.getInitialURL();
        if (mounted && url) {
          setLastDeepLinkUrl(url);
        }
      } catch {
        // ignore
      }
    };

    loadInitial();

    const subscription = Linking.addEventListener("url", ({ url }) => {
      setLastDeepLinkUrl(url);
    });

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  // ログイン画面で使用するロゴを先読みして遷移時の表示遅延を抑える
  useEffect(() => {
    let mounted = true;

    const preloadCriticalAssets = async () => {
      try {
        await Asset.loadAsync([
          require("../assets/images/login-logo-icon-preview.png"),
          require("../assets/images/login-logo-icon-optimized.png"),
        ]);
      } catch (error) {
        console.error("Failed to preload critical assets:", error);
      } finally {
        if (mounted) {
          setCriticalAssetsLoaded(true);
        }
      }
    };

    preloadCriticalAssets();

    return () => {
      mounted = false;
    };
  }, []);

  // オンボーディング完了時の処理
  const handleOnboardingComplete = async () => {
    try {
      await AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, "true");
      setHasSeenOnboarding(true);
    } catch (error) {
      console.error("Failed to save onboarding status:", error);
      setHasSeenOnboarding(true); // エラー時も進める
    }
  };

  // 通知をタップしたときのリスナーを設定
  useEffect(() => {
    const subscription = notificationService.addNotificationResponseListener(
      (response) => {
        const data = response.notification.request.content.data;

        // データに基づいて画面遷移
        if (data.screen === "recipes") {
          router.push("/(tabs)/recipes" as any);
        } else if (data.screen === "fridge") {
          router.push("/(tabs)/fridge" as any);
        }
      }
    );

    return () => subscription.remove();
  }, [router]);

  // アニメーションと初期設定、画像・フォントの準備が揃うまでスプラッシュを表示する。
  const shouldShowSplash =
    !splashAnimationComplete ||
    !fontsLoaded ||
    !isReady ||
    !criticalAssetsLoaded;

  if (shouldShowSplash) {
    return (
      <SplashScreen
        onAnimationComplete={() => {
          setSplashAnimationComplete(true);
        }}
      />
    );
  }

  // AuthProvider は常にラップ（オンボーディング中の Apple/Google ログインで実際に認証するため）
  return (
    <AuthProvider>
      <PremiumProvider>
        <GestureHandlerRootView style={{ flex: 1 }}>
          {!hasSeenOnboarding ? (
            <>
              <OnboardingScreen onComplete={handleOnboardingComplete} />
              <StatusBar style="auto" />
            </>
          ) : (
            <FridgeProvider>
              <ShoppingProvider>
                <RewardAdProvider>
                  <ThemeProvider
                    value={colorScheme === "dark" ? DarkTheme : DefaultTheme}
                  >
                    <Stack>
                      <Stack.Screen
                        name="(tabs)"
                        options={{ headerShown: false }}
                      />
                      <Stack.Screen
                        name="recipe-detail"
                        options={{
                          presentation: "card",
                          headerShown: false,
                        }}
                      />
                      <Stack.Screen
                        name="login"
                        options={{
                          presentation: "card",
                          title: "ログイン",
                          headerShown: false,
                        }}
                      />
                      <Stack.Screen
                        name="register"
                        options={{
                          presentation: "card",
                          title: "新規登録",
                          headerShown: false,
                        }}
                      />
                      <Stack.Screen
                        name="forgot-password"
                        options={{
                          presentation: "card",
                          title: "パスワードリセット",
                          headerShown: false,
                        }}
                      />
                      <Stack.Screen
                        name="reset-password"
                        options={{
                          presentation: "card",
                          title: "パスワード再設定",
                          headerShown: false,
                        }}
                      />
                      <Stack.Screen
                        name="scan-result"
                        options={{
                          presentation: "card",
                          title: "スキャン結果",
                          headerShown: false,
                        }}
                      />
                      <Stack.Screen
                        name="add-item"
                        options={{
                          presentation: "card",
                          title: "手動で登録",
                          headerShown: false,
                        }}
                      />
                      <Stack.Screen
                        name="edit-item"
                        options={{
                          presentation: "card",
                          title: "食材を編集",
                          headerShown: false,
                        }}
                      />
                      <Stack.Screen
                        name="camera-tips"
                        options={{
                          presentation: "card",
                          title: "撮り方のコツ",
                          headerShown: false,
                        }}
                      />
                      <Stack.Screen
                        name="premium"
                        options={{
                          presentation: "card",
                          title: "プレミアムプラン",
                          headerShown: false,
                        }}
                      />
                      <Stack.Screen
                        name="terms"
                        options={{
                          presentation: "card",
                          title: "利用規約",
                          headerShown: false,
                        }}
                      />
                      <Stack.Screen
                        name="notification-settings"
                        options={{
                          presentation: "card",
                          title: "通知設定",
                          headerShown: false,
                        }}
                      />
                      <Stack.Screen
                        name="privacy-policy"
                        options={{
                          presentation: "card",
                          title: "プライバシーポリシー",
                          headerShown: false,
                        }}
                      />
                      <Stack.Screen
                        name="help"
                        options={{
                          presentation: "card",
                          title: "ヘルプ",
                          headerShown: false,
                        }}
                      />
                      <Stack.Screen
                        name="recipe-generation-info"
                        options={{
                          presentation: "card",
                          title: "レシピ生成について",
                          headerShown: false,
                        }}
                      />
                      <Stack.Screen
                        name="information"
                        options={{
                          presentation: "card",
                          title: "お知らせ",
                          headerShown: false,
                        }}
                      />
                      <Stack.Screen
                        name="information-detail"
                        options={{
                          presentation: "card",
                          title: "お知らせ詳細",
                          headerShown: false,
                        }}
                      />
                      <Stack.Screen
                        name="modal"
                        options={{ presentation: "modal", title: "Modal" }}
                      />
                    </Stack>
                    <StatusBar style="auto" />
                  </ThemeProvider>
                </RewardAdProvider>
              </ShoppingProvider>
            </FridgeProvider>
          )}
        </GestureHandlerRootView>
      </PremiumProvider>
    </AuthProvider>
  );
}
