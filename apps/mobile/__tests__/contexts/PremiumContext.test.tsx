/** 課金 SDK の有無、購入、復元、バックエンドへの検証要求を確認する。 */
import React from "react";
import TestRenderer, { act } from "react-test-renderer";

const mockUseAuth = jest.fn();

const mockConfigureRevenueCat = jest.fn();
const mockGetCustomerInfo = jest.fn();
const mockGetOfferings = jest.fn();
const mockHasActiveEntitlement = jest.fn();
const mockIsPurchaseCancelled = jest.fn();
const mockIsRevenueCatAvailable = jest.fn();
const mockLogIn = jest.fn();
const mockLogOut = jest.fn();
const mockPurchasePackageWithRC = jest.fn();
const mockRestorePurchases = jest.fn();

const mockVerifySubscription = jest.fn();

const mockAddCustomerInfoUpdateListener = jest.fn();
const mockRemoveCustomerInfoUpdateListener = jest.fn();

jest.mock("@/contexts/AuthContext", () => ({
  useAuth: (...args: unknown[]) => mockUseAuth(...args),
}));

jest.mock("@/services/revenueCat", () => ({
  configureRevenueCat: (...args: unknown[]) => mockConfigureRevenueCat(...args),
  getCustomerInfo: (...args: unknown[]) => mockGetCustomerInfo(...args),
  getOfferings: (...args: unknown[]) => mockGetOfferings(...args),
  hasActiveEntitlement: (...args: unknown[]) => mockHasActiveEntitlement(...args),
  isPurchaseCancelled: (...args: unknown[]) => mockIsPurchaseCancelled(...args),
  isRevenueCatAvailable: (...args: unknown[]) => mockIsRevenueCatAvailable(...args),
  logIn: (...args: unknown[]) => mockLogIn(...args),
  logOut: (...args: unknown[]) => mockLogOut(...args),
  purchasePackage: (...args: unknown[]) => mockPurchasePackageWithRC(...args),
  restorePurchases: (...args: unknown[]) => mockRestorePurchases(...args),
}));

jest.mock("@/services/subscriptionApi", () => ({
  verifySubscription: (...args: unknown[]) => mockVerifySubscription(...args),
}));

jest.mock("react-native-purchases", () => ({
  __esModule: true,
  default: {
    addCustomerInfoUpdateListener: (...args: unknown[]) =>
      mockAddCustomerInfoUpdateListener(...args),
    removeCustomerInfoUpdateListener: (...args: unknown[]) =>
      mockRemoveCustomerInfoUpdateListener(...args),
  },
}));

jest.mock("@/utils/logger", () => ({
  logger: {
    debug: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

import { PremiumProvider, usePremiumContext } from "../../contexts/PremiumContext";

let latestPremium: ReturnType<typeof usePremiumContext> | null = null;

function PremiumConsumer() {
  latestPremium = usePremiumContext();
  return null;
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function renderPremiumTree() {
  let renderer!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = TestRenderer.create(
      <PremiumProvider>
        <PremiumConsumer />
      </PremiumProvider>
    );
  });
  await flush();
  return renderer;
}

describe("contexts/PremiumContext", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    latestPremium = null;
    mockUseAuth.mockReturnValue({ user: null });
    mockHasActiveEntitlement.mockReturnValue(false);
    mockIsPurchaseCancelled.mockReturnValue(false);
    mockVerifySubscription.mockResolvedValue({
      isPremium: false,
      expiresAt: null,
      verifiedFromRevenueCat: true,
    });
    mockGetCustomerInfo.mockResolvedValue({ entitlements: {} });
    mockGetOfferings.mockResolvedValue({ current: null });
  });

  it("RevenueCat 非対応時は isReady=true で purchase/restore は false", async () => {
    mockIsRevenueCatAvailable.mockReturnValue(false);

    await renderPremiumTree();

    expect(latestPremium).not.toBeNull();
    expect(latestPremium!.isAvailable).toBe(false);
    expect(latestPremium!.isReady).toBe(true);
    await expect(latestPremium!.purchasePackage({} as any)).resolves.toBe(false);
    await expect(latestPremium!.restore()).resolves.toBe(false);
    expect(mockConfigureRevenueCat).not.toHaveBeenCalled();
  });

  it("RevenueCat 対応時は configure + refresh + listener 登録を行う", async () => {
    mockIsRevenueCatAvailable.mockReturnValue(true);
    mockUseAuth.mockReturnValue({ user: { id: "user-1" } });
    mockHasActiveEntitlement.mockReturnValue(true);

    const renderer = await renderPremiumTree();

    expect(mockConfigureRevenueCat).toHaveBeenCalledWith("user-1");
    expect(mockGetCustomerInfo).toHaveBeenCalled();
    expect(mockGetOfferings).toHaveBeenCalled();
    expect(mockVerifySubscription).toHaveBeenCalled();
    expect(mockAddCustomerInfoUpdateListener).toHaveBeenCalledTimes(1);
    expect(latestPremium!.isReady).toBe(true);
    expect(latestPremium!.isPremium).toBe(true);

    await act(async () => {
      renderer.unmount();
    });
    expect(mockRemoveCustomerInfoUpdateListener).toHaveBeenCalledTimes(1);
  });

  it("purchasePackage/restore は成功時に true を返し backend verify を実行する", async () => {
    mockIsRevenueCatAvailable.mockReturnValue(true);
    mockUseAuth.mockReturnValue({ user: { id: "user-1" } });
    mockHasActiveEntitlement.mockReturnValue(true);
    mockPurchasePackageWithRC.mockResolvedValue({ customerInfo: { id: "ci1" } });
    mockRestorePurchases.mockResolvedValue({ id: "ci2" });

    await renderPremiumTree();
    mockVerifySubscription.mockClear();

    let purchaseResult = false;
    await act(async () => {
      purchaseResult = await latestPremium!.purchasePackage({ identifier: "pkg" } as any);
    });
    let restoreResult = false;
    await act(async () => {
      restoreResult = await latestPremium!.restore();
    });

    expect(purchaseResult).toBe(true);
    expect(restoreResult).toBe(true);

    expect(mockPurchasePackageWithRC).toHaveBeenCalled();
    expect(mockRestorePurchases).toHaveBeenCalled();
    expect(mockVerifySubscription).toHaveBeenCalledTimes(2);
  });

  it("purchasePackage はキャンセル時に false を返す", async () => {
    mockIsRevenueCatAvailable.mockReturnValue(true);
    mockUseAuth.mockReturnValue({ user: { id: "user-1" } });
    mockPurchasePackageWithRC.mockRejectedValue(new Error("cancelled"));
    mockIsPurchaseCancelled.mockReturnValue(true);

    await renderPremiumTree();

    let purchaseResult = true;
    await act(async () => {
      purchaseResult = await latestPremium!.purchasePackage({ identifier: "pkg" } as any);
    });
    expect(purchaseResult).toBe(false);
  });
});
