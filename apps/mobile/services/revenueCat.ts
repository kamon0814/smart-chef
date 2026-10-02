/**
 * RevenueCat service helpers
 */

import Constants from "expo-constants";
import { Platform } from "react-native";
import { logger } from "@/utils/logger";
import Purchases, {
  CustomerInfo,
  LOG_LEVEL,
  PURCHASES_ERROR_CODE,
  PurchasesOfferings,
  PurchasesPackage,
  PurchasesStoreProduct,
} from "react-native-purchases";

const isExpoGo =
  Constants.executionEnvironment === "storeClient" ||
  Constants.appOwnership === "expo";
const hasPurchasesModule =
  !!Purchases &&
  typeof (Purchases as any).configure === "function" &&
  typeof (Purchases as any).setLogLevel === "function";

let logHandlerInstalled = false;

function getApiKey(): string {
  if (Platform.OS === "ios") {
    return process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY ?? "";
  }
  if (Platform.OS === "android") {
    return process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY ?? "";
  }
  return "";
}

export function isRevenueCatAvailable(): boolean {
  if (isExpoGo) return false;
  if (!hasPurchasesModule) return false;
  return Boolean(getApiKey());
}

function installLogHandler() {
  if (logHandlerInstalled) return;
  if (!Purchases || typeof (Purchases as any).setLogHandler !== "function") {
    return;
  }

  // Prevent RevenueCat default logger from using console.error (which triggers RN LogBox "Console Error").
  // We keep logs, but route them through our logger so they appear as warn/debug instead.
  Purchases.setLogHandler((level: LOG_LEVEL, message: string) => {
    const text = `[RevenueCat] ${message}`;
    switch (level) {
      case LOG_LEVEL.DEBUG:
        logger.debug(text);
        break;
      case LOG_LEVEL.INFO:
        logger.info(text);
        break;
      case LOG_LEVEL.WARN:
        logger.warn(text);
        break;
      case LOG_LEVEL.ERROR:
        // In dev, logger.error is downgraded to warn to avoid red overlay; in prod, it uses console.error.
        logger.error(text);
        break;
      default:
        logger.info(text);
    }
  });

  logHandlerInstalled = true;
}

export function configureRevenueCat(appUserID?: string | null) {
  if (!isRevenueCatAvailable()) return;
  const apiKey = getApiKey();
  if (!Purchases) return;
  installLogHandler();
  if (typeof Purchases.setLogLevel === "function") {
    Purchases.setLogLevel(__DEV__ ? LOG_LEVEL.DEBUG : LOG_LEVEL.INFO);
  }
  if (typeof Purchases.configure === "function") {
    Purchases.configure({
      apiKey,
      appUserID: appUserID || undefined,
    });
  }
}

export async function getOfferings(): Promise<PurchasesOfferings> {
  return Purchases.getOfferings();
}

export async function getProducts(
  productIdentifiers: string[]
): Promise<PurchasesStoreProduct[]> {
  return Purchases.getProducts(productIdentifiers);
}

export async function getCustomerInfo(): Promise<CustomerInfo> {
  return Purchases.getCustomerInfo();
}

export async function logIn(appUserID: string) {
  return Purchases.logIn(appUserID);
}

export async function logOut() {
  return Purchases.logOut();
}

export async function purchasePackage(selected: PurchasesPackage) {
  return Purchases.purchasePackage(selected);
}

export async function purchaseProductByIdentifier(productIdentifier: string) {
  const products = await getProducts([productIdentifier]);
  const product = products[0];
  if (!product) {
    throw new Error(`[RevenueCat] Product not found: ${productIdentifier}`);
  }
  return Purchases.purchaseStoreProduct(product);
}

export async function restorePurchases() {
  return Purchases.restorePurchases();
}

export function isPurchaseCancelled(error: any): boolean {
  const code = error?.code;
  const purchasesCode =
    typeof code === "string"
      ? code
      : error?.userInfo?.code || error?.userInfo?.errorCode;
  return (
    error?.userCancelled === true ||
    purchasesCode === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR
  );
}

export function isProductAlreadyPurchased(error: any): boolean {
  const code = error?.code;
  const purchasesCode =
    typeof code === "string"
      ? code
      : error?.userInfo?.code || error?.userInfo?.errorCode;
  return purchasesCode === PURCHASES_ERROR_CODE.PRODUCT_ALREADY_PURCHASED_ERROR;
}

export function hasActiveEntitlement(info: CustomerInfo | null): boolean {
  if (!info) return false;
  const active = info.entitlements?.active || {};
  return Object.keys(active).length > 0;
}
