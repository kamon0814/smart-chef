/** 設定画面。テーマ、言語、アカウント操作、利用状態を管理する。 */
import { PremiumCrownIcon } from "@/components/PremiumCrownIcon";
import { useAuth } from "@/contexts/AuthContext";
import {
  getStoredTheme,
  setColorScheme,
  useColorScheme,
  type ThemePreference,
} from "@/hooks/use-color-scheme";
import {
  getStoredLocale,
  setLocale,
  useLocale,
  type LocalePreference,
} from "@/hooks/useLocale";
import { setI18nLocale, t } from "@/i18n";
import { API_URL } from "@/services/apiConfig";
import { getUsage } from "@/services/usageApi";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { getLocales } from "expo-localization";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Linking,
  Modal,
  Platform,
  ScrollView,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function SettingsScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const insets = useSafeAreaInsets();
  const { user, logout, deleteAccount } = useAuth();
  const [deletingAccount, setDeletingAccount] = useState(false);
  const appVersion = Constants.expoConfig?.version ?? "1.0.0";
  const [themePreference, setThemePreference] =
    useState<ThemePreference>("system");
  const [localePreference, setLocalePreference] =
    useState<LocalePreference>("system");
  const [isPremium, setIsPremium] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [diagnosticsUnlocked, setDiagnosticsUnlocked] = useState(false);
  const versionTapStateRef = useRef({ count: 0, lastAt: 0 });
  const resolvedLocale = useLocale();

  // 解決されたロケールが変更された時に i18n を更新
  useEffect(() => {
    setI18nLocale(resolvedLocale);
  }, [resolvedLocale]);

  // useLocale フックのリスナーで localePreference を同期
  // setLocale が呼ばれると useLocale のリスナーが自動的に更新する
  useEffect(() => {
    const updateLocalePreference = async () => {
      const stored = await getStoredLocale();
      setLocalePreference(stored);
    };
    updateLocalePreference();
    // resolvedLocale が変更された時にも更新
  }, [resolvedLocale]);

  /**
   * プレミアム状態を取得
   */
  useFocusEffect(
    useCallback(() => {
      getUsage()
        .then((res) => {
          setIsPremium(res.scan.remaining === -1);
        })
        .catch(() => {
          setIsPremium(false);
        });
    }, [])
  );

  /**
   * テーマ設定を取得
   */
  useEffect(() => {
    loadThemePreference();
    loadLocalePreference();
  }, []);

  const handleShowDiagnostics = () => {
    const lines = [
      `Platform: ${Platform.OS}`,
      `DEV_MODE: ${process.env.EXPO_PUBLIC_DEV_MODE ?? "(unset)"}`,
      `EXPO_PUBLIC_API_URL: ${process.env.EXPO_PUBLIC_API_URL ?? "(unset)"}`,
      `API_URL: ${API_URL}`,
      `ExecutionEnvironment: ${String(Constants.executionEnvironment ?? "")}`,
      `AppOwnership: ${String(Constants.appOwnership ?? "")}`,
      `IsDevice: ${String(Constants.isDevice ?? "")}`,
    ];

    Alert.alert(t("settings.versionInfo"), lines.join("\n"), [
      { text: t("common.ok") },
    ]);
  };

  const handleVersionInfoPress = () => {
    // Hide diagnostics behind repeated taps on the version row.
    // This keeps support/debug info available without exposing it to general users.
    const now = Date.now();
    const windowMs = 1500;
    const requiredTaps = 10;

    const state = versionTapStateRef.current;
    if (now - state.lastAt > windowMs) {
      state.count = 0;
    }
    state.lastAt = now;
    state.count += 1;

    if (diagnosticsUnlocked) {
      return;
    }

    if (state.count >= requiredTaps) {
      state.count = 0;
      setDiagnosticsUnlocked(true);
      handleShowDiagnostics();
    }
  };

  const loadThemePreference = async () => {
    try {
      const stored = await getStoredTheme();
      setThemePreference(stored);
    } catch (error) {
      console.error("Load Theme Error:", error);
    }
  };

  const loadLocalePreference = async () => {
    try {
      const stored = await getStoredLocale();
      // 保存された設定を反映（"system" も含む）
      setLocalePreference(stored);
    } catch (error) {
      console.error("Load Locale Error:", error);
    }
  };

  /**
   * ダークモード切り替え
   */
  const handleToggleDarkMode = async (value: boolean) => {
    const newTheme: ThemePreference = value ? "dark" : "light";
    setThemePreference(newTheme);
    await setColorScheme(newTheme);
  };

  const getLocaleLabel = (preference: LocalePreference) => {
    // 「system」の場合は端末の言語を表示（デフォルト動作）
    if (preference === "system") {
      const deviceLocales = getLocales();
      const lang = deviceLocales?.[0]?.languageCode ?? "ja";
      return lang === "en"
        ? t("settings.languageEnglish")
        : t("settings.languageJapanese");
    }
    return preference === "en"
      ? t("settings.languageEnglish")
      : t("settings.languageJapanese");
  };

  const handleSelectLanguage = () => {
    Alert.alert(t("settings.selectLanguage"), "", [
      {
        text: t("settings.languageJapanese"),
        onPress: async () => {
          await setLocale("ja");
          setLocalePreference("ja");
          setI18nLocale("ja");
        },
      },
      {
        text: t("settings.languageEnglish"),
        onPress: async () => {
          await setLocale("en");
          setLocalePreference("en");
          setI18nLocale("en");
        },
      },
      { text: t("common.cancel"), style: "cancel" },
    ]);
  };

  /**
   * ログアウト処理
   */
  const handleLogout = async () => {
    Alert.alert(t("common.logout"), t("settings.logoutConfirm"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.logout"),
        style: "destructive",
        onPress: async () => {
          try {
            await logout();
            Alert.alert(t("common.done"), t("settings.logoutDone"));
            router.replace("/login");
          } catch (error) {
            console.error("Logout Error:", error);
            Alert.alert(t("common.error"), t("settings.logoutFailed"));
          }
        },
      },
    ]);
  };

  /**
   * アプリを応援する（ストアレビュー）
   */
  const handleSupportApp = async () => {
    try {
      let url = "";
      if (Platform.OS === "ios") {
        // iOS App Store アプリページ
        const appStoreId = "6758878069";
        url = `https://apps.apple.com/app/id${appStoreId}`;
      } else if (Platform.OS === "android") {
        // Google Play Storeレビューページ
        const packageName = "com.smartchef.ai";
        url = `market://details?id=${packageName}&showAllReviews=true`;
      }

      if (url) {
        const canOpen = await Linking.canOpenURL(url);
        if (canOpen) {
          await Linking.openURL(url);
        } else {
          // フォールバック: Webブラウザで開く
          if (Platform.OS === "android") {
            await Linking.openURL(
              `https://play.google.com/store/apps/details?id=com.smartchef.ai&showAllReviews=true`
            );
          } else {
            // iOS のフォールバック: WebブラウザでApp Storeを開く
            await Linking.openURL(`https://apps.apple.com/app/id6758878069`);
          }
        }
      }
    } catch (error) {
      console.error("Support App Error:", error);
      Alert.alert(t("common.error"), t("settings.storeOpenFailed"));
    }
  };

  /**
   * お問い合わせ（メール）
   */
  const handleContact = async () => {
    try {
      const email = "kamonlab.app@gmail.com";
      const subject = encodeURIComponent(t("settings.contactSubject"));
      const url = `mailto:${email}?subject=${subject}`;

      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
      } else {
        Alert.alert(t("settings.contactTitle"), t("settings.contactFailed"), [
          { text: t("common.ok") },
        ]);
      }
    } catch (error) {
      console.error("Contact Error:", error);
      Alert.alert(t("settings.contactTitle"), t("settings.contactFailed"), [
        { text: t("common.ok") },
      ]);
    }
  };

  /**
   * アカウント削除（二重確認）
   */
  const handleDeleteAccount = () => {
    Alert.alert(
      t("settings.deleteAccountConfirm"),
      t("settings.deleteAccountWarning"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("settings.deleteConfirmButton"),
          style: "destructive",
          onPress: () => {
            Alert.alert(
              t("settings.deleteConfirmFinal"),
              t("settings.deleteConfirmFinalMessage"),
              [
                { text: t("common.cancel"), style: "cancel" },
                {
                  text: t("settings.deleteConfirmButton"),
                  style: "destructive",
                  onPress: async () => {
                    setDeletingAccount(true);
                    setShowAccountModal(false);
                    try {
                      await deleteAccount();
                      Alert.alert(
                        t("settings.accountDeleted"),
                        t("settings.accountDeletedMessage"),
                        [
                          {
                            text: t("common.ok"),
                            onPress: () => router.replace("/login"),
                          },
                        ]
                      );
                    } catch (error: any) {
                      setDeletingAccount(false);
                      Alert.alert(
                        t("common.error"),
                        error?.message || t("settings.deleteAccountFailed")
                      );
                    }
                  },
                },
              ]
            );
          },
        },
      ]
    );
  };

  return (
    <View
      className={`flex-1 ${
        isDark ? "bg-background-dark" : "bg-background-light"
      }`}
    >
      {/* Top App Bar */}
      <View
        className={`pb-4 border-b ${
          isDark
            ? "bg-background-dark border-white/10"
            : "bg-white border-gray-200"
        }`}
        style={{ paddingTop: insets.top + 12 }}
      >
        <View className="px-4">
          <View className="flex-row items-center mb-3">
            <View className="w-10" />
            <Text
              className={`text-2xl font-bold flex-1 text-center ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("settings.title")}
            </Text>
            <View className="w-10" />
          </View>
        </View>
      </View>

      <ScrollView className="flex-1">
        {/* Profile Section */}
        <TouchableOpacity
          onPress={() => {
            if (!user) {
              router.push("/login");
            } else {
              setShowAccountModal(true);
            }
          }}
          className={`mx-4 mt-4 mb-6 p-4 rounded-xl ${
            isDark
              ? "bg-white/5 border border-white/10"
              : "bg-white border border-gray-100"
          }`}
        >
          <View className="flex-row items-center gap-4">
            <View className="w-16 h-16 rounded-full border-2 border-primary bg-gray-300 items-center justify-center">
              {user ? (
                <Text className="text-2xl font-bold text-gray-700">
                  {user.name.charAt(0).toUpperCase()}
                </Text>
              ) : (
                <MaterialCommunityIcons
                  name="account"
                  size={32}
                  color="#6b7280"
                />
              )}
            </View>
            <View className="flex-1">
              <Text
                className={`text-lg font-bold ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
              >
                {user ? user.name : t("common.guest")}
              </Text>
              <Text
                className={`text-sm ${
                  isDark ? "text-gray-400" : "text-gray-600"
                }`}
              >
                {user ? user.email : t("common.loginRequired")}
              </Text>
            </View>
            <MaterialCommunityIcons
              name="chevron-right"
              size={24}
              color={isDark ? "#9ca3af" : "#6b7280"}
            />
          </View>
        </TouchableOpacity>

        {/* Premium Plan Section - ゴージャスなアピール */}
        <View className="px-4 mt-2 mb-4">
          <TouchableOpacity
            onPress={() => router.push("/premium")}
            activeOpacity={0.85}
            className={`rounded-2xl overflow-hidden border-2 ${
              isDark
                ? "bg-amber-500/15 border-amber-400/50"
                : "bg-amber-500/10 border-amber-400/40"
            }`}
            style={{
              shadowColor: "#f59e0b",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: isDark ? 0.25 : 0.2,
              shadowRadius: 12,
              elevation: 8,
            }}
          >
            <View className="p-5">
              <View className="flex-row items-center gap-4">
                <View
                  className="w-16 h-16 rounded-2xl items-center justify-center"
                  style={{
                    backgroundColor: isDark
                      ? "rgba(251,191,36,0.25)"
                      : "rgba(251,191,36,0.2)",
                    borderWidth: 2,
                    borderColor: "rgba(251,191,36,0.5)",
                  }}
                >
                  <PremiumCrownIcon size={40} isDark={isDark} />
                </View>
                <View className="flex-1">
                  <View className="flex-row items-center gap-2 mb-1">
                    <Text
                      className={`text-xl font-bold ${
                        isDark ? "text-amber-400" : "text-amber-600"
                      }`}
                    >
                      {t("settings.premium")}
                    </Text>
                    {isPremium && (
                      <View
                        className="px-2.5 py-1 rounded-full"
                        style={{
                          backgroundColor: isDark
                            ? "rgba(251,191,36,0.3)"
                            : "rgba(251,191,36,0.25)",
                        }}
                      >
                        <Text
                          className={`text-xs font-extrabold ${
                            isDark ? "text-amber-200" : "text-amber-800"
                          }`}
                        >
                          {t("settings.premiumActive")}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text
                    className={`text-sm leading-5 ${
                      isDark ? "text-amber-200/90" : "text-amber-800/90"
                    }`}
                  >
                    {t("settings.premiumDesc")}
                  </Text>
                  <Text
                    className={`text-base font-bold mt-1 ${
                      isDark ? "text-amber-300" : "text-amber-600"
                    }`}
                  >
                    {t("settings.premiumPrice")}
                  </Text>
                </View>
                <View
                  className="w-10 h-10 rounded-full items-center justify-center"
                  style={{
                    backgroundColor: isDark
                      ? "rgba(251,191,36,0.2)"
                      : "rgba(251,191,36,0.15)",
                  }}
                >
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={24}
                    color="#f59e0b"
                  />
                </View>
              </View>
              <View
                className={`flex-row items-center justify-center gap-1 mt-3 pt-3 ${
                  isDark
                    ? "border-t border-amber-400/20"
                    : "border-t border-amber-500/20"
                }`}
              >
                <MaterialCommunityIcons
                  name="infinity"
                  size={18}
                  color="#f59e0b"
                />
                <Text
                  className={`text-xs font-medium ${
                    isDark ? "text-amber-300/80" : "text-amber-700/80"
                  }`}
                >
                  {t("settings.premiumUnlimited")}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        </View>

        {/* Settings Sections */}
        <View className="px-4">
          {/* General Settings */}
          <Text
            className={`text-xs font-bold uppercase tracking-wider mb-3 ${
              isDark ? "text-gray-500" : "text-gray-400"
            }`}
          >
            {t("settings.general")}
          </Text>
          <View
            className={`rounded-xl mb-6 overflow-hidden ${
              isDark
                ? "bg-white/5 border border-white/10"
                : "bg-white border border-gray-100"
            }`}
          >
            <TouchableOpacity
              onPress={() => router.push("/notification-settings")}
              className={`flex-row items-center justify-between p-4 ${
                isDark ? "border-b border-white/10" : "border-b border-gray-100"
              }`}
            >
              <View className="flex-row items-center gap-3">
                <MaterialCommunityIcons name="bell" size={20} color="#2bee7c" />
                <Text
                  className={`text-base font-medium ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("settings.notification")}
                </Text>
              </View>
              <MaterialCommunityIcons
                name="chevron-right"
                size={20}
                color={isDark ? "#9ca3af" : "#6b7280"}
              />
            </TouchableOpacity>
            <View
              className={`flex-row items-center justify-between p-4 ${
                isDark
                  ? "border-b border-white/10 bg-white/5"
                  : "border-b border-gray-100 bg-gray-50"
              }`}
            >
              <View className="flex-row items-center gap-3">
                <MaterialCommunityIcons
                  name={isDark ? "weather-night" : "white-balance-sunny"}
                  size={22}
                  color="#2bee7c"
                />
                <Text
                  className={`text-base font-semibold ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("settings.darkMode")}
                </Text>
              </View>
              <Switch
                value={themePreference === "dark"}
                onValueChange={handleToggleDarkMode}
                trackColor={{
                  false: isDark ? "#6b7280" : "#d1d5db",
                  true: "#2bee7c",
                }}
                thumbColor="white"
                ios_backgroundColor={isDark ? "#6b7280" : "#d1d5db"}
                style={{
                  transform: [{ scaleX: 1.1 }, { scaleY: 1.1 }],
                }}
              />
            </View>
            <TouchableOpacity
              onPress={handleSelectLanguage}
              className="flex-row items-center justify-between p-4"
            >
              <View className="flex-row items-center gap-3">
                <MaterialCommunityIcons
                  name="translate"
                  size={20}
                  color="#2bee7c"
                />
                <Text
                  className={`text-base font-medium ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("settings.language")}
                </Text>
              </View>
              <View className="flex-row items-center gap-2">
                <Text
                  className={`text-sm ${
                    isDark ? "text-gray-400" : "text-gray-600"
                  }`}
                >
                  {getLocaleLabel(localePreference)}
                </Text>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={20}
                  color={isDark ? "#9ca3af" : "#6b7280"}
                />
              </View>
            </TouchableOpacity>
          </View>

          {/* Feedback */}
          <Text
            className={`text-xs font-bold uppercase tracking-wider mb-3 ${
              isDark ? "text-gray-500" : "text-gray-400"
            }`}
          >
            {t("settings.feedback")}
          </Text>
          <View
            className={`rounded-xl mb-6 overflow-hidden ${
              isDark
                ? "bg-white/5 border border-white/10"
                : "bg-white border border-gray-100"
            }`}
          >
            <TouchableOpacity
              onPress={handleSupportApp}
              className={`flex-row items-center justify-between p-4 ${
                isDark ? "border-b border-white/10" : "border-b border-gray-100"
              }`}
            >
              <View className="flex-row items-center gap-3">
                <MaterialCommunityIcons name="star" size={20} color="#2bee7c" />
                <Text
                  className={`text-base font-medium ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("settings.supportApp")}
                </Text>
              </View>
              <MaterialCommunityIcons
                name="chevron-right"
                size={20}
                color={isDark ? "#9ca3af" : "#6b7280"}
              />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleContact}
              className="flex-row items-center justify-between p-4"
            >
              <View className="flex-row items-center gap-3">
                <MaterialCommunityIcons
                  name="email"
                  size={20}
                  color="#2bee7c"
                />
                <Text
                  className={`text-base font-medium ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("settings.contact")}
                </Text>
              </View>
              <MaterialCommunityIcons
                name="chevron-right"
                size={20}
                color={isDark ? "#9ca3af" : "#6b7280"}
              />
            </TouchableOpacity>
          </View>

          {/* About */}
          <Text
            className={`text-xs font-bold uppercase tracking-wider mb-3 ${
              isDark ? "text-gray-500" : "text-gray-400"
            }`}
          >
            {t("settings.other")}
          </Text>
          <View
            className={`rounded-xl mb-6 overflow-hidden ${
              isDark
                ? "bg-white/5 border border-white/10"
                : "bg-white border border-gray-100"
            }`}
          >
            <TouchableOpacity
              onPress={() => router.push("/help")}
              className={`flex-row items-center justify-between p-4 ${
                isDark ? "border-b border-white/10" : "border-b border-gray-100"
              }`}
            >
              <View className="flex-row items-center gap-3">
                <MaterialCommunityIcons
                  name="help-circle"
                  size={20}
                  color="#2bee7c"
                />
                <Text
                  className={`text-base font-medium ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("settings.help")}
                </Text>
              </View>
              <MaterialCommunityIcons
                name="chevron-right"
                size={20}
                color={isDark ? "#9ca3af" : "#6b7280"}
              />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push("/privacy-policy")}
              className={`flex-row items-center justify-between p-4 ${
                isDark ? "border-b border-white/10" : "border-b border-gray-100"
              }`}
            >
              <View className="flex-row items-center gap-3">
                <MaterialCommunityIcons
                  name="shield-check"
                  size={20}
                  color="#2bee7c"
                />
                <Text
                  className={`text-base font-medium ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("settings.privacyPolicy")}
                </Text>
              </View>
              <MaterialCommunityIcons
                name="chevron-right"
                size={20}
                color={isDark ? "#9ca3af" : "#6b7280"}
              />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push("/terms")}
              className={`flex-row items-center justify-between p-4 ${
                isDark ? "border-b border-white/10" : "border-b border-gray-100"
              }`}
            >
              <View className="flex-row items-center gap-3">
                <MaterialCommunityIcons
                  name="file-document"
                  size={20}
                  color="#2bee7c"
                />
                <Text
                  className={`text-base font-medium ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("settings.termsOfService")}
                </Text>
              </View>
              <MaterialCommunityIcons
                name="chevron-right"
                size={20}
                color={isDark ? "#9ca3af" : "#6b7280"}
              />
            </TouchableOpacity>
            {/* バージョン情報は表示するが、診断情報（API URL等）は隠し操作でのみ表示 */}
            <TouchableOpacity
              onPress={handleVersionInfoPress}
              className="flex-row items-center justify-between p-4"
            >
              <View className="flex-row items-center gap-3">
                <MaterialCommunityIcons
                  name="information"
                  size={20}
                  color="#2bee7c"
                />
                <Text
                  className={`text-base font-medium ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("settings.versionInfo")}
                </Text>
              </View>
              <Text
                className={`text-sm ${
                  isDark ? "text-gray-400" : "text-gray-600"
                }`}
              >
                {appVersion}
              </Text>
            </TouchableOpacity>
            {diagnosticsUnlocked && (
              <TouchableOpacity
                onPress={handleShowDiagnostics}
                className={`flex-row items-center justify-between p-4 ${
                  isDark ? "border-t border-white/10" : "border-t border-gray-100"
                }`}
              >
                <View className="flex-row items-center gap-3">
                  <MaterialCommunityIcons name="bug" size={20} color="#2bee7c" />
                  <Text
                    className={`text-base font-medium ${
                      isDark ? "text-white" : "text-gray-900"
                    }`}
                  >
                    {t("settings.diagnostics")}
                  </Text>
                </View>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={20}
                  color={isDark ? "#9ca3af" : "#6b7280"}
                />
              </TouchableOpacity>
            )}
          </View>

          {/* 開発用: オンボーディングを再表示 */}
          {process.env.EXPO_PUBLIC_DEV_MODE === "true" && (
            <>
              <Text
                className={`text-xs font-bold uppercase tracking-wider mb-3 ${
                  isDark ? "text-gray-500" : "text-gray-400"
                }`}
              >
                {t("settings.devSection")}
              </Text>
              <TouchableOpacity
                onPress={async () => {
                  try {
                    await AsyncStorage.removeItem(
                      "@smart_chef:onboarding_done"
                    );
                    Alert.alert(
                      t("settings.onboardingResetDone"),
                      t("settings.onboardingResetDesc"),
                      [{ text: t("common.ok") }]
                    );
                  } catch {
                    Alert.alert(t("common.error"), t("settings.resetFailed"));
                  }
                }}
                className={`mb-6 rounded-xl p-4 ${
                  isDark
                    ? "bg-amber-500/10 border border-amber-500/30"
                    : "bg-amber-50 border border-amber-200"
                }`}
              >
                <View className="flex-row items-center gap-3">
                  <MaterialCommunityIcons
                    name="presentation-play"
                    size={20}
                    color="#d97706"
                  />
                  <Text
                    className={`text-base font-medium ${
                      isDark ? "text-amber-200" : "text-amber-800"
                    }`}
                  >
                    {t("settings.resetOnboarding")}
                  </Text>
                </View>
                <Text
                  className={`text-xs mt-1 ${
                    isDark ? "text-amber-200/70" : "text-amber-700/80"
                  }`}
                >
                  {t("settings.resetOnboardingDesc")}
                </Text>
              </TouchableOpacity>
            </>
          )}

          {/* Logout/Login Button */}
          {user ? (
            <TouchableOpacity
              onPress={handleLogout}
              className="mb-8 p-4 rounded-xl bg-red-500/10 border border-red-500/20"
            >
              <Text className="text-red-500 text-center font-bold text-base">
                {t("common.logout")}
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => router.push("/login")}
              className="mb-8 p-4 rounded-xl bg-primary"
            >
              <Text className="text-gray-900 text-center font-bold text-base">
                {t("common.login")}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* アカウント情報モーダル */}
      <Modal
        visible={showAccountModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAccountModal(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setShowAccountModal(false)}
          className="flex-1 bg-black/50 justify-center px-4"
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
          >
            <View
              className={`rounded-3xl p-6 ${
                isDark ? "bg-gray-800" : "bg-white"
              }`}
            >
              {/* ヘッダー */}
              <View className="flex-row items-center justify-between mb-6">
                <Text
                  className={`text-2xl font-bold ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("settings.accountInfo")}
                </Text>
                <TouchableOpacity
                  onPress={() => setShowAccountModal(false)}
                  className={`w-8 h-8 rounded-full items-center justify-center ${
                    isDark ? "bg-white/10" : "bg-gray-100"
                  }`}
                >
                  <MaterialCommunityIcons
                    name="close"
                    size={20}
                    color={isDark ? "#fff" : "#111814"}
                  />
                </TouchableOpacity>
              </View>

              {/* プロフィール情報 */}
              <View className="items-center mb-6">
                <View className="w-24 h-24 rounded-full border-2 border-primary bg-gray-300 items-center justify-center mb-4">
                  {user ? (
                    <Text className="text-4xl font-bold text-gray-700">
                      {user.name.charAt(0).toUpperCase()}
                    </Text>
                  ) : (
                    <MaterialCommunityIcons
                      name="account"
                      size={48}
                      color="#6b7280"
                    />
                  )}
                </View>
                <Text
                  className={`text-2xl font-bold mb-2 ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {user?.name || t("common.guest")}
                </Text>
                {isPremium && (
                  <View
                    className="px-3 py-1.5 rounded-full flex-row items-center mb-2"
                    style={{
                      backgroundColor: isDark
                        ? "rgba(251,191,36,0.2)"
                        : "rgba(251,191,36,0.15)",
                      borderWidth: 1,
                      borderColor: isDark
                        ? "rgba(251,191,36,0.35)"
                        : "rgba(251,191,36,0.25)",
                    }}
                  >
                    <MaterialCommunityIcons
                      name="crown"
                      size={16}
                      color={isDark ? "#fcd34d" : "#b45309"}
                    />
                    <Text
                      className={`ml-1.5 text-sm font-extrabold ${
                        isDark ? "text-amber-300" : "text-amber-700"
                      }`}
                    >
                      {t("common.premiumInUse")}
                    </Text>
                  </View>
                )}
              </View>

              {/* アカウント詳細情報 */}
              <View className="gap-4">
                {/* メールアドレス */}
                <View
                  className={`p-4 rounded-xl ${
                    isDark
                      ? "bg-white/5 border border-white/10"
                      : "bg-gray-50 border border-gray-200"
                  }`}
                >
                  <Text
                    className={`text-xs font-bold uppercase tracking-wider mb-2 ${
                      isDark ? "text-gray-500" : "text-gray-400"
                    }`}
                  >
                    {t("settings.emailAddress")}
                  </Text>
                  <Text
                    className={`text-base ${
                      isDark ? "text-white" : "text-gray-900"
                    }`}
                  >
                    {user?.email || t("common.unset")}
                  </Text>
                </View>

                {/* プレミアム状態 */}
                <View
                  className={`p-4 rounded-xl ${
                    isDark
                      ? "bg-white/5 border border-white/10"
                      : "bg-gray-50 border border-gray-200"
                  }`}
                >
                  <Text
                    className={`text-xs font-bold uppercase tracking-wider mb-2 ${
                      isDark ? "text-gray-500" : "text-gray-400"
                    }`}
                  >
                    {t("settings.plan")}
                  </Text>
                  <View className="flex-row items-center gap-2">
                    {isPremium ? (
                      <>
                        <MaterialCommunityIcons
                          name="crown"
                          size={20}
                          color={isDark ? "#fcd34d" : "#b45309"}
                        />
                        <Text
                          className={`text-base font-bold ${
                            isDark ? "text-amber-300" : "text-amber-700"
                          }`}
                        >
                          {t("settings.premiumPlan")}
                        </Text>
                      </>
                    ) : (
                      <>
                        <MaterialCommunityIcons
                          name="account"
                          size={20}
                          color={isDark ? "#9ca3af" : "#6b7280"}
                        />
                        <Text
                          className={`text-base ${
                            isDark ? "text-gray-300" : "text-gray-700"
                          }`}
                        >
                          {t("settings.freePlan")}
                        </Text>
                      </>
                    )}
                  </View>
                </View>

                {/* プレミアムアップグレードボタン（フリーの場合） */}
                {!isPremium && (
                  <TouchableOpacity
                    onPress={() => {
                      setShowAccountModal(false);
                      router.push("/premium");
                    }}
                    className={`p-4 rounded-xl border-2 ${
                      isDark
                        ? "bg-amber-500/15 border-amber-400/50"
                        : "bg-amber-500/10 border-amber-400/40"
                    }`}
                    style={{
                      shadowColor: "#f59e0b",
                      shadowOffset: { width: 0, height: 4 },
                      shadowOpacity: isDark ? 0.25 : 0.2,
                      shadowRadius: 12,
                      elevation: 8,
                    }}
                  >
                    <View className="flex-row items-center justify-center gap-2">
                      <MaterialCommunityIcons
                        name="crown"
                        size={20}
                        color={isDark ? "#fcd34d" : "#b45309"}
                      />
                      <Text
                        className={`text-base font-bold ${
                          isDark ? "text-amber-300" : "text-amber-700"
                        }`}
                      >
                        {t("settings.upgradePremium")}
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}

                {/* アカウント削除 */}
                <TouchableOpacity
                  onPress={handleDeleteAccount}
                  disabled={deletingAccount}
                  className="mt-4 p-4 rounded-xl bg-red-500/10 border border-red-500/20"
                >
                  <Text className="text-red-500 text-center font-bold text-base">
                    {deletingAccount
                      ? t("settings.deletingAccount")
                      : t("settings.deleteAccount")}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}
