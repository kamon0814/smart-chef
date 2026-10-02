/**
 * App Banner Ad (AdMob)
 * Expo Go では無効化し、安全にスキップ
 */

import { useColorScheme } from "@/hooks/use-color-scheme";
import { usePremium } from "@/hooks/usePremium";
import { logger } from "@/utils/logger";
import Constants from "expo-constants";
import React, { useEffect, useRef, useState } from "react";
import { Platform, View } from "react-native";
import { getUsage } from "@/services/usageApi";

const PROD_BANNER_AD_UNIT_ID_IOS =
  process.env.EXPO_PUBLIC_ADMOB_BANNER_IOS ?? "";
const PROD_BANNER_AD_UNIT_ID_ANDROID =
  process.env.EXPO_PUBLIC_ADMOB_BANNER_ANDROID ?? "";

const isExpoGo =
  Constants.executionEnvironment === "storeClient" ||
  Constants.appOwnership === "expo";

let AdModule: any = null;
let TestIds: any = null;

try {
  if (!isExpoGo) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- Loaded conditionally to avoid Expo Go runtime failure.
    const adsModule = require("react-native-google-mobile-ads");
    AdModule = adsModule;
    TestIds = adsModule.TestIds;
  }
} catch (e) {
  logger.warn("[BannerAd] react-native-google-mobile-ads is not available:", e);
}

export const APP_BANNER_HEIGHT = 60;

const useTestAdIds =
  process.env.EXPO_PUBLIC_ADMOB_USE_TEST_IDS?.toLowerCase() === "true";
const bannerDebugEnabled =
  __DEV__ ||
  process.env.EXPO_PUBLIC_ADMOB_BANNER_DEBUG?.toLowerCase() === "true";

function logBannerTrace(message: string, details?: unknown) {
  if (!bannerDebugEnabled) return;
  if (__DEV__) {
    logger.debug(message, details);
    return;
  }
  // TestFlight/Release では info/log が端末ログに出ないことがあるため、
  // debug有効時は error レベルで確実に可視化する。
  logger.error(message, details);
}

function logBannerError(message: string, details?: unknown) {
  logger.error(message, details);
}

function resolveAdUnitId(): string | null {
  if (!AdModule || !TestIds) return null;
  // 本番では ANCHORED_ADAPTIVE_BANNER を使用するため、テストも ADAPTIVE_BANNER で統一
  if (__DEV__ || useTestAdIds) return TestIds.ADAPTIVE_BANNER ?? TestIds.BANNER;
  const unitId =
    Platform.OS === "ios"
      ? PROD_BANNER_AD_UNIT_ID_IOS
      : PROD_BANNER_AD_UNIT_ID_ANDROID;
  if (!unitId) {
    logger.warn("[BannerAd] Missing banner ad unit id for production.");
    return null;
  }
  return unitId;
}

type AppBannerAdProps = {
  onVisibilityChange?: (visible: boolean) => void;
};

export function AppBannerAd({ onVisibilityChange }: AppBannerAdProps = {}) {
  const isDark = useColorScheme() === "dark";
  const { isPremium: isPremiumRc, isReady, isAvailable } = usePremium();
  const [isPremiumUsage, setIsPremiumUsage] = useState<boolean | null>(null);
  const hiddenReasonLogSetRef = useRef<Set<string>>(new Set());
  const lastVisibilityRef = useRef<boolean>(false);
  const isAdAvailable = !isExpoGo && !!AdModule;
  const adUnitId = isAdAvailable ? resolveAdUnitId() : null;

  const logHiddenReasonOnce = (reason: string, details?: Record<string, unknown>) => {
    if (hiddenReasonLogSetRef.current.has(reason)) return;
    hiddenReasonLogSetRef.current.add(reason);
    logBannerTrace(`[BannerAd] hidden (${reason})`, details);
  };

  const emitVisibility = (visible: boolean) => {
    if (lastVisibilityRef.current === visible) return;
    lastVisibilityRef.current = visible;
    onVisibilityChange?.(visible);
  };

  useEffect(() => {
    let cancelled = false;
    getUsage()
      .then((res) => {
        if (!cancelled) {
          setIsPremiumUsage(res.scan.remaining === -1);
        }
      })
      .catch(() => {
        if (!cancelled) {
          // 実機ネットワーク不調時でも広告を表示できるよう、RevenueCat判定を優先する
          setIsPremiumUsage(null);
          logBannerTrace("[BannerAd] usage check failed; fallback to RevenueCat state");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!isAdAvailable || !AdModule) {
    emitVisibility(false);
    logHiddenReasonOnce("ad_module_unavailable", {
      isExpoGo,
      hasAdModule: !!AdModule,
      executionEnvironment: Constants.executionEnvironment,
      appOwnership: Constants.appOwnership,
    });
    return null;
  }
  const { BannerAd, BannerAdSize } = AdModule;
  if (!adUnitId) {
    emitVisibility(false);
    logHiddenReasonOnce("missing_ad_unit_id", {
      platform: Platform.OS,
      isDev: __DEV__,
      useTestAdIds,
      hasIosProdUnitId: !!PROD_BANNER_AD_UNIT_ID_IOS,
      hasAndroidProdUnitId: !!PROD_BANNER_AD_UNIT_ID_ANDROID,
    });
    return null;
  }
  if (isAvailable && !isReady) {
    emitVisibility(false);
    logHiddenReasonOnce("premium_state_not_ready", {
      isAvailable,
      isReady,
    });
    return null;
  }
  if (isPremiumRc) {
    emitVisibility(false);
    logHiddenReasonOnce("premium_by_revenuecat", { isPremiumRc });
    return null;
  }
  if (isPremiumUsage) {
    emitVisibility(false);
    logHiddenReasonOnce("premium_by_usage_api", { isPremiumUsage });
    return null;
  }

  return (
    <View
      style={{
        backgroundColor: isDark ? "#0f1b14" : "#ffffff",
        paddingBottom: 0,
        height: APP_BANNER_HEIGHT,
        justifyContent: "center",
        alignItems: "center",
        width: "100%",
      }}
    >
      <BannerAd
        unitId={adUnitId}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        requestOptions={{
          requestNonPersonalizedAdsOnly: true,
        }}
        onAdLoaded={() => {
          emitVisibility(true);
          logBannerTrace("[BannerAd] onAdLoaded", {
            adUnitId,
            platform: Platform.OS,
          });
        }}
        onAdFailedToLoad={(error: unknown) => {
          emitVisibility(false);
          const adError =
            typeof error === "object" && error !== null
              ? (error as {
                  code?: string;
                  domain?: string;
                  message?: string;
                })
              : {};
          logBannerError("[BannerAd] onAdFailedToLoad", {
            adUnitId,
            platform: Platform.OS,
            code: adError.code ?? "unknown",
            domain: adError.domain ?? "unknown",
            message: adError.message ?? "unknown",
          });
        }}
      />
    </View>
  );
}
