/**
 * プレミアムプラン誘導画面（添付画像の雰囲気に寄せたレイアウト）
 */

import { PremiumCrownIcon } from "@/components/PremiumCrownIcon";
import { useAuth } from "@/contexts/AuthContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLocale } from "@/hooks/useLocale";
import { usePremium } from "@/hooks/usePremium";
import { t } from "@/i18n";
import { getProducts } from "@/services/revenueCat";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import type {
  PurchasesPackage,
  PurchasesStoreProduct,
} from "react-native-purchases";
import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Linking,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const MONTHLY_PRICE = 350;
const ANNUAL_PRICE = 2980;
const MONTHLY_PRICE_USD = 1.99;
const ANNUAL_PRICE_USD = 19.99;
const IOS_MONTHLY_PRODUCT_ID =
  process.env.EXPO_PUBLIC_IOS_MONTHLY_PRODUCT_ID?.trim() ||
  "SmartChef_Premium_Monthly";
const IOS_ANNUAL_PRODUCT_ID =
  process.env.EXPO_PUBLIC_IOS_ANNUAL_PRODUCT_ID?.trim() ||
  "SmartChef_Premium_Annual";

const FREE_BASE_PER_DAY = 3;
const AD_UNLOCK_PER_DAY = 2;
const FREE_TOTAL_PER_DAY = FREE_BASE_PER_DAY + AD_UNLOCK_PER_DAY;

const FREE_SAVED_RECIPES_LIMIT = 30;
const PREMIUM_SAVED_RECIPES_LIMIT = 500;

type PlanType = "monthly" | "annual";
type AppLanguage = "ja" | "en";

function normalizeLanguage(locale: string): AppLanguage {
  return locale === "en" ? "en" : "ja";
}

function getFallbackCurrency(language: AppLanguage): "JPY" | "USD" {
  return language === "en" ? "USD" : "JPY";
}

function getFallbackAmount(plan: PlanType, language: AppLanguage): number {
  if (language === "en") {
    return plan === "monthly" ? MONTHLY_PRICE_USD : ANNUAL_PRICE_USD;
  }
  return plan === "monthly" ? MONTHLY_PRICE : ANNUAL_PRICE;
}

function formatCurrency(amount: number, currencyCode: string, locale: string) {
  const normalizedLocale = locale === "en" ? "en-US" : "ja-JP";
  try {
    return new Intl.NumberFormat(normalizedLocale, {
      style: "currency",
      currency: currencyCode,
    }).format(amount);
  } catch {
    if (currencyCode === "JPY") {
      return `¥${Math.round(amount)}`;
    }
    return `$${amount.toFixed(2)}`;
  }
}

function getPlanPriceText(
  storeProduct: PurchasesStoreProduct | null,
  pkg: PurchasesPackage | null,
  plan: PlanType,
  locale: string
) {
  const language = normalizeLanguage(locale);

  // 日本語表示時は円建てを優先し、USDなど他通貨の混在表示を避ける
  if (language === "ja") {
    const currencyCode =
      storeProduct?.currencyCode ?? pkg?.product?.currencyCode ?? "";
    if (currencyCode === "JPY") {
      const jpyStorePrice = storeProduct?.priceString ?? pkg?.product?.priceString;
      if (jpyStorePrice) return jpyStorePrice;
    }
    const fallbackAmount = getFallbackAmount(plan, "ja");
    return formatCurrency(fallbackAmount, "JPY", locale);
  }

  const fetchedStorePrice = storeProduct?.priceString;
  if (fetchedStorePrice) return fetchedStorePrice;

  const storePrice = pkg?.product?.priceString;
  if (storePrice) return storePrice;

  const fallbackAmount = getFallbackAmount(plan, language);
  const fallbackCurrency = getFallbackCurrency(language);
  return formatCurrency(fallbackAmount, fallbackCurrency, locale);
}

function getAnnualPerMonthText(
  storeProduct: PurchasesStoreProduct | null,
  pkg: PurchasesPackage | null,
  locale: string
) {
  const language = normalizeLanguage(locale);

  if (language === "ja") {
    const currencyCode =
      storeProduct?.currencyCode ?? pkg?.product?.currencyCode ?? "";
    if (currencyCode === "JPY") {
      const jpyPerMonthString =
        storeProduct?.pricePerMonthString ?? pkg?.product?.pricePerMonthString;
      if (jpyPerMonthString) return jpyPerMonthString;
      const jpyPerMonth =
        storeProduct?.pricePerMonth ?? pkg?.product?.pricePerMonth;
      if (typeof jpyPerMonth === "number") {
        return formatCurrency(jpyPerMonth, "JPY", locale);
      }
    }
    const fallbackAmount = getFallbackAmount("monthly", "ja");
    return formatCurrency(fallbackAmount, "JPY", locale);
  }

  const fetchedStorePerMonthString = storeProduct?.pricePerMonthString;
  if (fetchedStorePerMonthString) return fetchedStorePerMonthString;

  const fetchedStorePerMonth = storeProduct?.pricePerMonth;
  const fetchedStoreCurrencyCode = storeProduct?.currencyCode;
  if (
    typeof fetchedStorePerMonth === "number" &&
    typeof fetchedStoreCurrencyCode === "string"
  ) {
    return formatCurrency(fetchedStorePerMonth, fetchedStoreCurrencyCode, locale);
  }

  const pricePerMonthString = pkg?.product?.pricePerMonthString;
  if (pricePerMonthString) return pricePerMonthString;

  const pricePerMonth = pkg?.product?.pricePerMonth;
  const currencyCode = pkg?.product?.currencyCode;
  if (typeof pricePerMonth === "number" && currencyCode) {
    return formatCurrency(pricePerMonth, currencyCode, locale);
  }

  const fallbackAmount = getFallbackAmount("monthly", language);
  const fallbackCurrency = getFallbackCurrency(language);
  return formatCurrency(fallbackAmount, fallbackCurrency, locale);
}

function pickOffering(
  offerings:
    | {
        current?: { availablePackages?: PurchasesPackage[] } | null;
        all?: Record<string, { availablePackages?: PurchasesPackage[] }>;
      }
    | null
    | undefined
) {
  const current = offerings?.current;
  if ((current?.availablePackages?.length ?? 0) > 0) {
    return current;
  }
  const allOfferings = offerings?.all ? Object.values(offerings.all) : [];
  return (
    allOfferings.find((o) => (o?.availablePackages?.length ?? 0) > 0) ?? null
  );
}

function findPackageForPlan(
  availablePackages: PurchasesPackage[] | null | undefined,
  plan: PlanType
): PurchasesPackage | null {
  const packages = availablePackages ?? [];
  const targetType = plan === "monthly" ? "MONTHLY" : "ANNUAL";
  const byType = packages.find((p) => p.packageType === targetType);
  if (byType) return byType;

  // Fallback 1: サブスク期間（P1M / P1Y）から推定
  const byPeriod = packages.find((p) => {
    const period = `${p.product?.subscriptionPeriod ?? ""}`.toUpperCase();
    if (!period) return false;
    return plan === "monthly"
      ? period.includes("P1M")
      : period.includes("P1Y") || period.includes("P12M");
  });
  if (byPeriod) return byPeriod;

  // Fallback: packageType が CUSTOM/UNKNOWN でも identifier から推定して拾う
  const pattern =
    plan === "monthly"
      ? /(\$rc_monthly|monthly|month|月額|月)/i
      : /(\$rc_annual|annual|yearly|year|年額|年)/i;

  return (
    packages.find((p) =>
      pattern.test(
        `${p.identifier ?? ""} ${p.product?.identifier ?? ""} ${
          p.product?.title ?? ""
        } ${p.product?.description ?? ""} ${
          p.product?.subscriptionPeriod ?? ""
        }`
      )
    ) ?? null
  );
}

function pickSingleAvailablePackage(
  availablePackages: PurchasesPackage[] | null | undefined
): PurchasesPackage | null {
  const packages = availablePackages ?? [];
  if (packages.length !== 1) return null;
  return packages[0] ?? null;
}

export default function PremiumScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const locale = useLocale();
  const { user } = useAuth();
  const {
    isPremium,
    isReady,
    isAvailable,
    offerings,
    customerInfo,
    lastPurchaseError,
    purchasePackage,
    purchaseProductById,
    restore,
    refresh,
  } = usePremium();
  const [selectedPlan, setSelectedPlan] = useState<"monthly" | "annual">(
    "annual"
  );
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [storeProductsById, setStoreProductsById] = useState<
    Record<string, PurchasesStoreProduct>
  >({});

  const currentOffering = useMemo(() => pickOffering(offerings), [offerings]);
  const monthlyPackage = useMemo(
    () => findPackageForPlan(currentOffering?.availablePackages, "monthly"),
    [currentOffering]
  );
  const annualPackage = useMemo(
    () => findPackageForPlan(currentOffering?.availablePackages, "annual"),
    [currentOffering]
  );
  const monthlyStoreProduct = storeProductsById[IOS_MONTHLY_PRODUCT_ID] ?? null;
  const annualStoreProduct = storeProductsById[IOS_ANNUAL_PRODUCT_ID] ?? null;
  const annualPerMonthText = useMemo(
    () => getAnnualPerMonthText(annualStoreProduct, annualPackage, locale),
    [annualPackage, annualStoreProduct, locale]
  );
  const selectedPackage =
    selectedPlan === "monthly" ? monthlyPackage : annualPackage;

  useEffect(() => {
    if (!isAvailable || !isReady || Platform.OS !== "ios") return;

    let cancelled = false;

    const loadStoreProducts = async () => {
      try {
        const products = await getProducts([
          IOS_MONTHLY_PRODUCT_ID,
          IOS_ANNUAL_PRODUCT_ID,
        ]);
        if (cancelled) return;
        const mapped = products.reduce<Record<string, PurchasesStoreProduct>>(
          (acc, product) => {
            acc[product.identifier] = product;
            return acc;
          },
          {}
        );
        setStoreProductsById(mapped);
      } catch {
        // Store価格が取得できない場合は、既存のオファリング価格/フォールバック表示を使う
      }
    };

    loadStoreProducts();

    return () => {
      cancelled = true;
    };
  }, [isAvailable, isReady]);

  useEffect(() => {
    // 片方だけ取得できた場合は、利用可能なプランをデフォルト選択する
    if (selectedPlan === "annual" && !annualPackage && monthlyPackage) {
      setSelectedPlan("monthly");
      return;
    }
    if (selectedPlan === "monthly" && !monthlyPackage && annualPackage) {
      setSelectedPlan("annual");
    }
  }, [annualPackage, monthlyPackage, selectedPlan]);

  const showPurchaseFailureAlert = () => {
    if (lastPurchaseError === "PURCHASE_CANCELLED") return;
    if (lastPurchaseError === "ALREADY_SUBSCRIBED") {
      Alert.alert(
        t("premium.error"),
        t("premium.alreadySubscribedCurrentPlan"),
        [{ text: t("common.ok") }]
      );
      return;
    }
    const reason = lastPurchaseError?.trim();
    const message = reason
      ? `${t("premium.purchaseFailed")}\n\n${reason}`
      : t("premium.purchaseFailed");
    Alert.alert(t("premium.error"), message, [{ text: t("common.ok") }]);
  };

  const handleSubscribe = async () => {
    if (!user) {
      Alert.alert(t("premium.loginRequired"), t("premium.loginRequiredDesc"), [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("premium.login"),
          onPress: () => router.push("/login"),
        },
      ]);
      return;
    }
    if (!isAvailable) {
      Alert.alert(t("premium.comingSoon"), t("premium.comingSoonDesc"), [
        { text: t("common.ok") },
      ]);
      return;
    }

    const selectedProductId =
      Platform.OS === "ios"
        ? selectedPlan === "monthly"
          ? IOS_MONTHLY_PRODUCT_ID
          : IOS_ANNUAL_PRODUCT_ID
        : "";

    const latestCustomerInfo = (await refresh()).customerInfo ?? customerInfo;
    const activeSubscriptions = latestCustomerInfo?.activeSubscriptions ?? [];
    if (selectedProductId && activeSubscriptions.includes(selectedProductId)) {
      Alert.alert(
        t("premium.error"),
        t("premium.alreadySubscribedCurrentPlan"),
        [{ text: t("common.ok") }]
      );
      return;
    }

    // オファー未取得時は1回だけ再取得してから購入を試行
    let pkg =
      selectedPackage ??
      pickSingleAvailablePackage(currentOffering?.availablePackages);
    if (!pkg) {
      const result = await refresh();
      const nextOfferings = result?.offerings ?? offerings ?? null;
      const nextCurrent = pickOffering(nextOfferings);
      const monthly = findPackageForPlan(
        nextCurrent?.availablePackages,
        "monthly"
      );
      const annual = findPackageForPlan(nextCurrent?.availablePackages, "annual");
      pkg = selectedPlan === "monthly" ? monthly : annual;
      if (!pkg) {
        pkg = pickSingleAvailablePackage(nextCurrent?.availablePackages);
      }

      if (!pkg && monthly && !annual) {
        setSelectedPlan("monthly");
        Alert.alert(
          t("premium.error"),
          t("premium.annualUnavailableSwitchToMonthly"),
          [{ text: t("common.ok") }]
        );
        return;
      }

      if (!pkg && annual && !monthly) {
        setSelectedPlan("annual");
        Alert.alert(
          t("premium.error"),
          t("premium.monthlyUnavailableSwitchToAnnual"),
          [{ text: t("common.ok") }]
        );
        return;
      }
    }
    if (!pkg) {
      const fallbackProductId = selectedProductId;
      if (fallbackProductId) {
        try {
          setIsPurchasing(true);
          const purchased = await purchaseProductById(fallbackProductId);
          if (purchased) return;
          showPurchaseFailureAlert();
          return;
        } finally {
          setIsPurchasing(false);
        }
      }

      Alert.alert(
        t("premium.error"),
        t("premium.offeringsFetchFailed"),
        [{ text: t("common.ok") }]
      );
      return;
    }
    try {
      setIsPurchasing(true);
      const ok = await purchasePackage(pkg);
      if (!ok) {
        showPurchaseFailureAlert();
      }
    } finally {
      setIsPurchasing(false);
    }
  };

  const handleManageSubscription = async () => {
    try {
      if (Platform.OS === "ios") {
        // iOS: App Storeの購読管理ページ
        const url = "https://apps.apple.com/account/subscriptions";
        const canOpen = await Linking.canOpenURL(url);
        if (canOpen) {
          await Linking.openURL(url);
        } else {
          Alert.alert(
            t("premium.manageSubscription"),
            t("premium.manageSubscriptionIOS"),
            [{ text: t("common.ok") }]
          );
        }
      } else if (Platform.OS === "android") {
        // Android: Google Playの購読管理ページ
        const url = "https://play.google.com/store/account/subscriptions";
        const canOpen = await Linking.canOpenURL(url);
        if (canOpen) {
          await Linking.openURL(url);
        } else {
          Alert.alert(
            t("premium.manageSubscription"),
            t("premium.manageSubscriptionAndroid"),
            [{ text: t("common.ok") }]
          );
        }
      } else {
        Alert.alert(
          t("premium.manageSubscription"),
          t("premium.manageSubscriptionGeneric"),
          [{ text: t("common.ok") }]
        );
      }
    } catch (error) {
      console.error("Failed to open subscription management:", error);
      Alert.alert(t("premium.error"), t("premium.errorOpenFailed"), [
        { text: t("common.ok") },
      ]);
    }
  };

  const bg = isDark ? "bg-background-dark" : "bg-background-light";
  const iconTint = "#f59e0b";

  return (
    <View className={`flex-1 ${bg}`}>
      {/* 右上×で閉じる */}
      <View style={{ paddingTop: insets.top + 10 }} className="px-4">
        <View className="flex-row items-center justify-end">
          <TouchableOpacity
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full items-center justify-center"
            style={{
              backgroundColor: isDark
                ? "rgba(255,255,255,0.10)"
                : "rgba(0,0,0,0.06)",
            }}
          >
            <MaterialCommunityIcons
              name="close"
              size={22}
              color={isDark ? "white" : "#111814"}
            />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 18 }}
      >
        {/* タイトル */}
        <View className="items-center px-6 mt-2">
          <View
            className="rounded-3xl items-center justify-center"
            style={{
              width: 72,
              height: 72,
              backgroundColor: isDark
                ? "rgba(251,191,36,0.22)"
                : "rgba(251,191,36,0.16)",
            }}
          >
            <PremiumCrownIcon size={44} isDark={isDark} />
          </View>
          <Text
            className={`mt-4 text-4xl font-extrabold ${
              isDark ? "text-white" : "text-gray-900"
            }`}
          >
            {t("premium.appNamePremium")}
          </Text>
          {/* 加入中ステータス */}
          {isPremium && (
            <View
              className={`mt-3 px-4 py-2 rounded-full ${
                isDark ? "bg-amber-500/20" : "bg-amber-500/15"
              }`}
            >
              <Text
                className={`text-sm font-extrabold ${
                  isDark ? "text-amber-300" : "text-amber-700"
                }`}
              >
                {t("premium.active")}
              </Text>
            </View>
          )}
        </View>

        {/* メリット（アイコン＝カメラ等） */}
        <View className="px-6 mt-5">
          {[
            {
              icon: "camera" as const,
              title: t("premium.unlimitedScan"),
              desc: t("premium.unlimitedScanDesc"),
            },
            {
              icon: "chef-hat" as const,
              title: t("premium.unlimitedRecipe"),
              desc: t("premium.unlimitedRecipeDesc"),
            },
            {
              icon: "bookmark" as const,
              title: t("premium.moreSavedRecipes", {
                limit: PREMIUM_SAVED_RECIPES_LIMIT,
              }),
              desc: t("premium.moreSavedRecipesDesc"),
            },
            {
              icon: "bullhorn-variant-outline" as const,
              title: t("premium.noAds"),
              desc: t("premium.noAdsDesc"),
            },
          ].map((b) => (
            <View key={b.title} className="flex-row items-start gap-3 py-2.5">
              <View
                className="w-10 h-10 rounded-full items-center justify-center"
                style={{
                  backgroundColor: isDark
                    ? "rgba(251,191,36,0.18)"
                    : "rgba(251,191,36,0.12)",
                }}
              >
                <MaterialCommunityIcons
                  name={b.icon}
                  size={22}
                  color={iconTint}
                />
              </View>
              <View className="flex-1">
                <Text
                  className={`text-lg font-extrabold ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {b.title}
                </Text>
                <Text
                  className={`text-base mt-0.5 ${
                    isDark ? "text-gray-300" : "text-gray-600"
                  }`}
                >
                  {isPremium ? t("premium.youAreUsing") : b.desc}
                </Text>
              </View>
            </View>
          ))}
          <Text
            className={`text-sm mt-3 ${
              isDark ? "text-gray-400" : "text-gray-500"
            }`}
          >
            {t("premium.freePlanInfo", {
              free: FREE_BASE_PER_DAY,
              ad: AD_UNLOCK_PER_DAY,
              total: FREE_TOTAL_PER_DAY,
              limit: FREE_SAVED_RECIPES_LIMIT,
            })}
          </Text>
        </View>

        {/* プラン選択（年額→月額） - 未加入時のみ表示 */}
        {!isPremium && (
          <>
            <View className="px-6 mt-4">
              {/* 年額 */}
              <TouchableOpacity
                onPress={() => setSelectedPlan("annual")}
                className={`rounded-2xl p-4 border-2 ${
                  selectedPlan === "annual"
                    ? "border-amber-400 bg-amber-500/10"
                    : isDark
                    ? "border-white/15 bg-white/5"
                    : "border-gray-200 bg-white"
                }`}
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <View
                      className={`w-5 h-5 rounded-full border-2 items-center justify-center ${
                        selectedPlan === "annual"
                          ? "border-amber-500"
                          : "border-gray-300"
                      }`}
                    >
                      {selectedPlan === "annual" && (
                        <View className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                      )}
                    </View>
                    <Text
                      className={`text-base font-bold ${
                        isDark ? "text-white" : "text-gray-900"
                      }`}
                    >
                      {t("premium.annualPlan")}
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text
                      className={`text-3xl font-extrabold ${
                        isDark ? "text-white" : "text-gray-900"
                      }`}
                    >
                      {getPlanPriceText(
                        annualStoreProduct,
                        annualPackage,
                        "annual",
                        locale
                      )}
                      <Text className="text-base font-bold text-gray-500">
                        {t("premium.perYear")}
                      </Text>
                    </Text>
                    <Text
                      className={`text-sm ${
                        isDark ? "text-gray-300" : "text-gray-600"
                      }`}
                    >
                      {annualPerMonthText}
                      {t("premium.perMonth")}
                    </Text>
                  </View>
                </View>
                <View className="mt-3 self-end px-3 py-1 rounded-full bg-amber-500/20">
                  <Text className="text-xs font-bold text-amber-700">
                    {t("premium.recommended")}
                  </Text>
                </View>
              </TouchableOpacity>

              {/* 月額 */}
              <TouchableOpacity
                onPress={() => setSelectedPlan("monthly")}
                className={`mt-3 rounded-2xl p-4 border-2 ${
                  selectedPlan === "monthly"
                    ? "border-amber-400 bg-amber-500/10"
                    : isDark
                    ? "border-white/15 bg-white/5"
                    : "border-gray-200 bg-white"
                }`}
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <View
                      className={`w-5 h-5 rounded-full border-2 items-center justify-center ${
                        selectedPlan === "monthly"
                          ? "border-amber-500"
                          : "border-gray-300"
                      }`}
                    >
                      {selectedPlan === "monthly" && (
                        <View className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                      )}
                    </View>
                    <Text
                      className={`text-base font-bold ${
                        isDark ? "text-white" : "text-gray-900"
                      }`}
                    >
                      {t("premium.monthlyPlan")}
                    </Text>
                  </View>
                  <Text
                    className={`text-3xl font-extrabold ${
                      isDark ? "text-white" : "text-gray-900"
                    }`}
                  >
                    {getPlanPriceText(
                      monthlyStoreProduct,
                      monthlyPackage,
                      "monthly",
                      locale
                    )}
                    <Text className="text-base font-bold text-gray-500">
                      {t("premium.perMonth")}
                    </Text>
                  </Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* CTA - 未加入時 */}
            <View className="px-6 mt-4 mb-2">
              <TouchableOpacity
                onPress={handleSubscribe}
                disabled={isPurchasing}
                className="py-4 rounded-2xl items-center"
                style={{
                  backgroundColor: "#f59e0b",
                  opacity: isPurchasing ? 0.6 : 1,
                }}
              >
                <Text className="text-gray-900 font-extrabold text-lg">
                  {t("premium.subscribe")}
                </Text>
                <Text className="text-gray-800/80 text-sm mt-1">
                  {selectedPlan === "monthly"
                    ? `${getPlanPriceText(
                        monthlyStoreProduct,
                        monthlyPackage,
                        "monthly",
                        locale
                      )}${t("premium.perMonth")}`
                    : `${getPlanPriceText(
                        annualStoreProduct,
                        annualPackage,
                        "annual",
                        locale
                      )}${t("premium.perYear")}`}
                </Text>
              </TouchableOpacity>
            </View>

            <Text
              className={`text-center text-sm ${
                isDark ? "text-gray-400" : "text-gray-500"
              }`}
            >
              {t("premium.cancelAnytime")}
            </Text>

            <View className="px-6 mt-2">
              <Text
                className={`text-center text-xs ${
                  isDark ? "text-gray-500" : "text-gray-500"
                }`}
              >
                {t("premium.legalNotice")}
              </Text>
              <View className="mt-1 flex-row items-center justify-center">
                <TouchableOpacity onPress={() => router.push("/terms")}>
                  <Text
                    className={`text-xs underline ${
                      isDark ? "text-primary" : "text-green-600"
                    }`}
                  >
                    {t("auth.terms")}
                  </Text>
                </TouchableOpacity>
                <Text
                  className={`mx-2 text-xs ${
                    isDark ? "text-gray-500" : "text-gray-500"
                  }`}
                >
                  /
                </Text>
                <TouchableOpacity onPress={() => router.push("/privacy-policy")}>
                  <Text
                    className={`text-xs underline ${
                      isDark ? "text-primary" : "text-green-600"
                    }`}
                  >
                    {t("auth.privacyPolicy")}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View className="px-6 mt-3">
              <TouchableOpacity
                onPress={async () => {
                  const ok = await restore();
                  if (!ok) {
                    Alert.alert(t("premium.error"), t("premium.errorOpenFailed"), [
                      { text: t("common.ok") },
                    ]);
                  }
                }}
                className="py-3 rounded-2xl items-center border"
                style={{
                  borderColor: isDark ? "rgba(255,255,255,0.2)" : "#e5e7eb",
                }}
              >
                <Text
                  className={`text-sm font-bold ${
                    isDark ? "text-gray-200" : "text-gray-700"
                  }`}
                >
                  {t("premium.restore")}
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}

        {/* CTA - 加入中 */}
        {isPremium && (
          <View className="px-6 mt-4 mb-2">
            <TouchableOpacity
              onPress={handleManageSubscription}
              className="py-4 rounded-2xl items-center border-2"
              style={{
                backgroundColor: isDark
                  ? "rgba(251,191,36,0.15)"
                  : "rgba(251,191,36,0.10)",
                borderColor: "#f59e0b",
              }}
            >
              <Text
                className={`font-extrabold text-lg ${
                  isDark ? "text-amber-300" : "text-amber-700"
                }`}
              >
                {t("premium.managePlan")}
              </Text>
              <Text
                className={`text-sm mt-1 ${
                  isDark ? "text-gray-300" : "text-gray-600"
                }`}
              >
                {t("premium.managePlanDesc")}
              </Text>
            </TouchableOpacity>
            <Text
              className={`mt-3 text-center text-sm ${
                isDark ? "text-gray-400" : "text-gray-500"
              }`}
            >
              {t("premium.cancelNote")}
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}
