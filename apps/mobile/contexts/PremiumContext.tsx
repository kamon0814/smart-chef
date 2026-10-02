/**
 * Premium subscription state (RevenueCat)
 */

import { useAuth } from "@/contexts/AuthContext";
import {
  configureRevenueCat,
  getCustomerInfo,
  getOfferings,
  hasActiveEntitlement,
  isProductAlreadyPurchased,
  isPurchaseCancelled,
  isRevenueCatAvailable,
  logIn,
  logOut,
  purchasePackage as purchasePackageWithRC,
  purchaseProductByIdentifier,
  restorePurchases,
} from "@/services/revenueCat";
import { verifySubscription } from "@/services/subscriptionApi";
import { logger } from "@/utils/logger";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  CustomerInfo,
  PurchasesOfferings,
  PurchasesPackage,
} from "react-native-purchases";
import Purchases from "react-native-purchases";

interface PremiumContextValue {
  isPremium: boolean;
  isReady: boolean;
  isAvailable: boolean;
  offerings: PurchasesOfferings | null;
  customerInfo: CustomerInfo | null;
  lastPurchaseError: string | null;
  refresh: () => Promise<{
    customerInfo: CustomerInfo | null;
    offerings: PurchasesOfferings | null;
  }>;
  purchasePackage: (pkg: PurchasesPackage) => Promise<boolean>;
  purchaseProductById: (productIdentifier: string) => Promise<boolean>;
  restore: () => Promise<boolean>;
}

const PremiumContext = createContext<PremiumContextValue | null>(null);

export function PremiumProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [offerings, setOfferings] = useState<PurchasesOfferings | null>(null);
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo | null>(null);
  const [lastPurchaseError, setLastPurchaseError] = useState<string | null>(
    null
  );
  const [isReady, setIsReady] = useState(false);
  const isAvailable = isRevenueCatAvailable();

  const configuredRef = useRef(false);
  const lastUserIdRef = useRef<string | null>(null);

  const isPremium = useMemo(
    () => hasActiveEntitlement(customerInfo),
    [customerInfo]
  );

  const syncSubscriptionToBackend = useCallback(
    async (trigger: "configure" | "purchase" | "restore") => {
      try {
        const result = await verifySubscription();
        if (!result.verifiedFromRevenueCat) {
          logger.warn(
            `[Premium] Backend verify on ${trigger} used DB cache fallback`
          );
        }
      } catch (error) {
        logger.warn(`[Premium] Backend verify on ${trigger} failed:`, error);
      }
    },
    []
  );

  const refresh = useCallback(async (): Promise<{
    customerInfo: CustomerInfo | null;
    offerings: PurchasesOfferings | null;
  }> => {
    if (!isAvailable) {
      setIsReady(true);
      return { customerInfo: null, offerings: null };
    }
    try {
      // 権利状態と商品一覧は独立している。片方の失敗で他方の表示を止めない。
      const [infoResult, offeringsResult] = await Promise.allSettled([
        getCustomerInfo(),
        getOfferings(),
      ]);

      let info: CustomerInfo | null = null;
      let currentOfferings: PurchasesOfferings | null = null;

      if (infoResult.status === "fulfilled") {
        info = infoResult.value;
        setCustomerInfo(info);
      } else {
        logger.warn("[Premium] Failed to fetch customer info:", infoResult.reason);
      }

      if (offeringsResult.status === "fulfilled") {
        currentOfferings = offeringsResult.value;
        setOfferings(currentOfferings);
      } else {
        logger.warn("[Premium] Failed to fetch offerings:", offeringsResult.reason);
      }

      const offeringsErrorMessage =
        offeringsResult.status === "rejected" &&
        typeof (offeringsResult.reason as any)?.message === "string"
          ? ((offeringsResult.reason as any).message as string)
          : "";
      if (offeringsErrorMessage.includes("configuration")) {
        logger.warn(
          "[Premium] RevenueCat の Offerings と API キーの設定を確認してください。"
        );
      }

      return { customerInfo: info, offerings: currentOfferings };
    } catch (error) {
      logger.warn("[Premium] Failed to refresh:", error);
      return { customerInfo: null, offerings: null };
    } finally {
      setIsReady(true);
    }
  }, [isAvailable]);

  useEffect(() => {
    if (!isAvailable) {
      setIsReady(true);
      return;
    }

    const userId = user?.id ?? null;

    const configure = async () => {
      try {
        // SDK は一度だけ初期化し、アカウント変更時だけ RevenueCat の利用者を切り替える。
        if (!configuredRef.current) {
          configureRevenueCat(userId);
          configuredRef.current = true;
          lastUserIdRef.current = userId;
        } else if (userId && userId !== lastUserIdRef.current) {
          await logIn(userId);
          lastUserIdRef.current = userId;
        } else if (!userId && lastUserIdRef.current) {
          await logOut();
          lastUserIdRef.current = null;
        }

        await refresh();

        if (userId) {
          await syncSubscriptionToBackend("configure");
        }
      } catch (error) {
        logger.warn("[Premium] Configure failed:", error);
        setIsReady(true);
      }
    };

    configure();
  }, [isAvailable, refresh, syncSubscriptionToBackend, user?.id]);

  useEffect(() => {
    if (!isAvailable) return;
    const listener = (info: CustomerInfo) => {
      setCustomerInfo(info);
    };
    Purchases.addCustomerInfoUpdateListener(listener);
    return () => {
      Purchases.removeCustomerInfoUpdateListener(listener);
    };
  }, [isAvailable]);

  const purchasePackage = useCallback(
    async (pkg: PurchasesPackage): Promise<boolean> => {
      if (!isAvailable) return false;
      setLastPurchaseError(null);
      try {
        const result = await purchasePackageWithRC(pkg);
        let info = result.customerInfo;
        setCustomerInfo(info);

        // RevenueCat 側の反映遅延を吸収するため、短時間だけ再確認する
        let purchased = hasActiveEntitlement(info);
        if (!purchased) {
          for (let i = 0; i < 2; i += 1) {
            await new Promise((resolve) => setTimeout(resolve, 1200));
            try {
              info = await getCustomerInfo();
              setCustomerInfo(info);
              purchased = hasActiveEntitlement(info);
              if (purchased) break;
            } catch (error) {
              logger.warn("[Premium] Failed to re-fetch customer info:", error);
            }
          }
        }

        if (purchased) {
          await syncSubscriptionToBackend("purchase");
          return true;
        }

        setLastPurchaseError(
          "Purchase completed, but no active entitlement was found. Check RevenueCat entitlement mapping."
        );
        logger.warn(
          "[Premium] Purchase completed without active entitlement. Check RevenueCat products/entitlements mapping."
        );
        return false;
      } catch (error: any) {
        if (isPurchaseCancelled(error)) {
          setLastPurchaseError("PURCHASE_CANCELLED");
          return false;
        }
        if (isProductAlreadyPurchased(error)) {
          try {
            const restoredInfo = await restorePurchases();
            setCustomerInfo(restoredInfo);
            const restored = hasActiveEntitlement(restoredInfo);
            if (restored) {
              await syncSubscriptionToBackend("restore");
              return true;
            }
          } catch (restoreError) {
            logger.warn(
              "[Premium] Auto-restore after already purchased failed:",
              restoreError
            );
          }
          setLastPurchaseError("ALREADY_SUBSCRIBED");
          return false;
        }
        const message =
          typeof error?.message === "string"
            ? error.message
            : "Unknown purchase error";
        setLastPurchaseError(message);
        logger.warn("[Premium] Purchase failed:", error);
        return false;
      }
    },
    [isAvailable, syncSubscriptionToBackend]
  );

  const purchaseProductById = useCallback(
    async (productIdentifier: string): Promise<boolean> => {
      if (!isAvailable) return false;
      setLastPurchaseError(null);
      try {
        const result = await purchaseProductByIdentifier(productIdentifier);
        let info = result.customerInfo;
        setCustomerInfo(info);

        let purchased = hasActiveEntitlement(info);
        if (!purchased) {
          for (let i = 0; i < 2; i += 1) {
            await new Promise((resolve) => setTimeout(resolve, 1200));
            try {
              info = await getCustomerInfo();
              setCustomerInfo(info);
              purchased = hasActiveEntitlement(info);
              if (purchased) break;
            } catch (error) {
              logger.warn("[Premium] Failed to re-fetch customer info:", error);
            }
          }
        }

        if (purchased) {
          await syncSubscriptionToBackend("purchase");
          return true;
        }

        setLastPurchaseError(
          "Purchase completed, but no active entitlement was found. Check RevenueCat entitlement mapping."
        );
        logger.warn(
          "[Premium] Purchase by product ID completed without active entitlement."
        );
        return false;
      } catch (error: any) {
        if (isPurchaseCancelled(error)) {
          setLastPurchaseError("PURCHASE_CANCELLED");
          return false;
        }
        if (isProductAlreadyPurchased(error)) {
          try {
            const restoredInfo = await restorePurchases();
            setCustomerInfo(restoredInfo);
            const restored = hasActiveEntitlement(restoredInfo);
            if (restored) {
              await syncSubscriptionToBackend("restore");
              return true;
            }
          } catch (restoreError) {
            logger.warn(
              "[Premium] Auto-restore after already purchased failed:",
              restoreError
            );
          }
          setLastPurchaseError("ALREADY_SUBSCRIBED");
          return false;
        }
        const message =
          typeof error?.message === "string"
            ? error.message
            : "Unknown purchase error";
        setLastPurchaseError(message);
        logger.warn("[Premium] Purchase by product ID failed:", error);
        return false;
      }
    },
    [isAvailable, syncSubscriptionToBackend]
  );

  const restore = useCallback(async (): Promise<boolean> => {
    if (!isAvailable) return false;
    try {
      const info = await restorePurchases();
      setCustomerInfo(info);
      const restored = hasActiveEntitlement(info);
      if (restored) {
        await syncSubscriptionToBackend("restore");
      }
      return restored;
    } catch (error) {
      logger.warn("[Premium] Restore failed:", error);
      return false;
    }
  }, [isAvailable, syncSubscriptionToBackend]);

  const value: PremiumContextValue = {
    isPremium,
    isReady,
    isAvailable,
    offerings,
    customerInfo,
    lastPurchaseError,
    refresh,
    purchasePackage,
    purchaseProductById,
    restore,
  };

  return (
    <PremiumContext.Provider value={value}>{children}</PremiumContext.Provider>
  );
}

export function usePremiumContext() {
  const ctx = useContext(PremiumContext);
  if (!ctx) {
    throw new Error("usePremiumContext must be used within PremiumProvider");
  }
  return ctx;
}
