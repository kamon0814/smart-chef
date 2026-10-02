/**
 * Reward Ad Context
 * リワード動画広告の表示とリワード付与を管理
 * Expo Goでは動作しないため、動的に読み込む
 */

import * as adRewardService from "@/services/adRewardService";
import { logger } from "@/utils/logger";
import Constants from "expo-constants";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

// モジュール読み込み確認用のログ（最上部に配置）
logger.debug("[RewardAd] ===== RewardAdContext.tsx MODULE LOADED =====");

// Expo Goかどうかを判定
const isExpoGo =
  Constants.executionEnvironment === "storeClient" ||
  Constants.appOwnership === "expo";

// デバッグ情報をログ出力
logger.debug("[RewardAd] Execution environment:", {
  executionEnvironment: Constants.executionEnvironment,
  appOwnership: Constants.appOwnership,
  isExpoGo,
});

// 動的に広告モジュールを読み込む（Expo Goでは失敗する）
let AdModule: any = null;
let TestIds: any = null;
let mobileAdsFn: any = null;
try {
  if (!isExpoGo) {
    const adsModule = require("react-native-google-mobile-ads");
    AdModule = adsModule;
    TestIds = adsModule.TestIds;
    // mobileAdsはデフォルトエクスポート（関数を返す関数）
    mobileAdsFn = adsModule.default || adsModule;
    logger.debug("[RewardAd] Ad module loaded successfully", {
      hasDefault: !!adsModule.default,
      hasMobileAds: typeof mobileAdsFn === "function",
    });
  } else {
    logger.debug("[RewardAd] Skipping ad module load (Expo Go detected)");
  }
} catch (e) {
  logger.warn("[RewardAd] react-native-google-mobile-ads is not available:", e);
}

// 本番用ID
const PROD_REWARDED_AD_UNIT_ID_IOS = "ca-app-pub-8676581312574697/4767039962";
const PROD_REWARDED_AD_UNIT_ID_ANDROID =
  "ca-app-pub-8676581312574697/8746539775";

const useTestAdIds =
  process.env.EXPO_PUBLIC_ADMOB_USE_TEST_IDS?.toLowerCase() === "true";

function getRewardedAdUnitId(): string {
  if (!AdModule || !TestIds) {
    throw new Error("Ad module not available");
  }
  // 開発中、または EXPO_PUBLIC_ADMOB_USE_TEST_IDS=true のときはテスト広告（TestFlight での動作確認用）
  if (__DEV__ || useTestAdIds) {
    return TestIds.REWARDED;
  }
  const Platform = AdModule.Platform;
  return Platform.OS === "ios"
    ? PROD_REWARDED_AD_UNIT_ID_IOS
    : PROD_REWARDED_AD_UNIT_ID_ANDROID;
}

type RewardType = "scan" | "recipe";

interface RewardAdContextValue {
  showRewardAd: (type: RewardType) => Promise<boolean>;
  isLoading: boolean;
  isReady: boolean;
}

const RewardAdContext = createContext<RewardAdContextValue | null>(null);

export function RewardAdProvider({ children }: { children: React.ReactNode }) {
  logger.debug("[RewardAd] ===== RewardAdProvider RENDERED =====");

  const [isLoading, setIsLoading] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const adRef = useRef<any>(null);
  const resolveRef = useRef<((earned: boolean) => void) | null>(null);
  const rewardTypeRef = useRef<RewardType | null>(null);

  const pendingShowRef = useRef<RewardType | null>(null);

  // Expo Goまたは広告モジュールが利用できない場合は空のコンテキストを提供
  const isAdAvailable = !isExpoGo && AdModule !== null;

  logger.debug("[RewardAd] RewardAdProvider initial state:", {
    isExpoGo,
    hasAdModule: AdModule !== null,
    hasMobileAdsFn: mobileAdsFn !== null,
    isAdAvailable,
  });

  // デバッグ情報
  useEffect(() => {
    logger.debug("[RewardAd] Provider state:", {
      isExpoGo,
      hasAdModule: AdModule !== null,
      isAdAvailable,
      isLoading,
      isReady,
    });
  }, [isAdAvailable, isLoading, isReady]);

  const loadAd = useCallback(() => {
    if (adRef.current || !isAdAvailable || !AdModule) {
      logger.debug("[RewardAd] loadAd skipped:", {
        hasAd: adRef.current !== null,
        isAdAvailable,
        hasAdModule: AdModule !== null,
      });
      return;
    }
    try {
      const { RewardedAd, RewardedAdEventType, AdEventType } = AdModule;
      const adUnitId = getRewardedAdUnitId();
      logger.debug("[RewardAd] Loading ad with unit ID:", adUnitId);
      const ad = RewardedAd.createForAdRequest(adUnitId);
      adRef.current = ad;
      let isClosed = false;
      let isResolved = false;
      let isCleanedUp = false;
      let closedFallbackTimer: ReturnType<typeof setTimeout> | null = null;

      const resolveOnce = (value: boolean) => {
        if (isResolved) return;
        isResolved = true;
        resolveRef.current?.(value);
        resolveRef.current = null;
      };

      let unloadLoaded: () => void = () => {};
      let unloadEarned: () => void = () => {};
      let unloadClosed: () => void = () => {};
      let unloadError: () => void = () => {};

      const cleanup = () => {
        if (isCleanedUp) return;
        isCleanedUp = true;
        if (closedFallbackTimer) {
          clearTimeout(closedFallbackTimer);
          closedFallbackTimer = null;
        }
        unloadLoaded();
        unloadEarned();
        unloadClosed();
        unloadError();
      };

      const cleanupAndReload = () => {
        cleanup();
        if (isAdAvailable) {
          logger.debug("[RewardAd] Reloading ad after close");
          loadAd();
        }
      };

      unloadLoaded = ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
        logger.debug("[RewardAd] Ad loaded successfully");
        setIsReady(true);
        setIsLoading(false);
        if (pendingShowRef.current) {
          const t = pendingShowRef.current;
          pendingShowRef.current = null;
          rewardTypeRef.current = t;
          logger.debug("[RewardAd] Showing ad immediately (pending request)");
          ad.show();
        }
      });

      unloadEarned = ad.addAdEventListener(
        RewardedAdEventType.EARNED_REWARD,
        async () => {
          logger.debug("[RewardAd] Reward earned!");
          const type = rewardTypeRef.current;
          let added = false;
          if (type === "scan") {
            added = await adRewardService.addPendingScanReward({
              ignoreDailyLimit: true,
            });
            logger.debug("[RewardAd] Added pending scan reward:", added);
          } else if (type === "recipe") {
            added = await adRewardService.addPendingRecipeReward({
              ignoreDailyLimit: true,
            });
            logger.debug("[RewardAd] Added pending recipe reward:", added);
          }

          resolveOnce(added);
          rewardTypeRef.current = null;

          // CLOSED 後に EARNED_REWARD が来る端末差分を吸収
          if (isClosed) {
            cleanupAndReload();
          }
        }
      );

      unloadClosed = ad.addAdEventListener(AdEventType.CLOSED, () => {
        logger.debug("[RewardAd] Ad closed");
        isClosed = true;
        setIsReady(false);
        adRef.current = null;

        if (isResolved) {
          rewardTypeRef.current = null;
          cleanupAndReload();
          return;
        }

        // CLOSE が先に来ても EARNED_REWARD を取りこぼさないよう少し待つ
        closedFallbackTimer = setTimeout(() => {
          if (!isResolved) {
            logger.warn("[RewardAd] Closed before reward event, resolving false");
            resolveOnce(false);
          }
          rewardTypeRef.current = null;
          cleanupAndReload();
        }, 1200);
      });

      unloadError = ad.addAdEventListener(AdEventType.ERROR, (error: any) => {
        const code = error?.code ?? error?.nativeEvent?.code;
        const message = error?.message ?? error?.nativeEvent?.message;
        logger.error("[RewardAd] Ad load/display error:", {
          code,
          message,
          domain: error?.domain ?? error?.nativeEvent?.domain,
          full: error,
        });
        if (code === "error-code-no-fill" || message?.includes("no fill")) {
          logger.warn(
            "[RewardAd] No fill: AdMob に在庫がありません。TestFlight/未公開アプリでは発生しやすいです。"
          );
        }
        setIsLoading(false);
        setIsReady(false);
        adRef.current = null;
        rewardTypeRef.current = null;
        resolveOnce(false);
        cleanup();
      });

      logger.debug("[RewardAd] Starting ad load...");
      ad.load();
    } catch (error) {
      logger.error("Failed to load ad:", error);
      setIsLoading(false);
      setIsReady(false);
      resolveRef.current?.(false);
      resolveRef.current = null;
    }
  }, [isAdAvailable]);

  useEffect(() => {
    if (!isAdAvailable || !AdModule || !mobileAdsFn) {
      logger.debug("[RewardAd] Skipping AdMob initialization:", {
        isAdAvailable,
        hasAdModule: AdModule !== null,
        hasMobileAdsFn: mobileAdsFn !== null,
      });
      return;
    }
    logger.debug("[RewardAd] Initializing AdMob...");
    mobileAdsFn()
      .initialize()
      .then(() => {
        logger.debug("[RewardAd] AdMob initialized successfully");
        loadAd();
      })
      .catch((e: unknown) => {
        logger.error("[RewardAd] AdMob init error:", e);
      });
  }, [loadAd, isAdAvailable]);

  const showRewardAd = useCallback(
    (type: RewardType): Promise<boolean> => {
      logger.debug("[RewardAd] showRewardAd called:", {
        type,
        isAdAvailable,
        hasAdModule: AdModule !== null,
        isReady,
        hasAd: adRef.current !== null,
      });

      if (!isAdAvailable || !AdModule) {
        logger.warn("[RewardAd] Ad not available, returning false");
        return Promise.resolve(false);
      }
      return new Promise((resolve) => {
        resolveRef.current = resolve;
        rewardTypeRef.current = type;

        const ad = adRef.current;
        if (ad && isReady) {
          logger.debug("[RewardAd] Showing loaded ad");
          setIsReady(false);
          try {
            ad.show();
            logger.debug("[RewardAd] ad.show() called successfully");
          } catch (error) {
            logger.error("[RewardAd] Failed to show ad:", error);
            resolve(false);
            resolveRef.current = null;
            rewardTypeRef.current = null;
          }
          return;
        }
        logger.debug("[RewardAd] Ad not ready, loading...", {
          hasAd: ad !== null,
          isReady,
          isLoading,
        });
        setIsLoading(true);
        pendingShowRef.current = type;
        loadAd();
      });
    },
    [isReady, loadAd, isAdAvailable]
  );

  const value: RewardAdContextValue = {
    showRewardAd,
    isLoading: isAdAvailable ? isLoading : false,
    isReady: isAdAvailable ? isReady : false,
  };

  return (
    <RewardAdContext.Provider value={value}>
      {children}
    </RewardAdContext.Provider>
  );
}

export function useRewardAd() {
  const ctx = useContext(RewardAdContext);
  if (!ctx) {
    throw new Error("useRewardAd must be used within RewardAdProvider");
  }
  return ctx;
}

/** プロバイダー外では null を返す（広告未対応時など） */
export function useRewardAdOptional() {
  return useContext(RewardAdContext);
}
