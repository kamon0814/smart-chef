/** ホーム画面。冷蔵庫の概要、カメラスキャン、利用枠と広告表示をまとめる。 */
import { APP_BANNER_HEIGHT, AppBannerAd } from "@/components/ads/BannerAd";
import { PremiumCrownIcon } from "@/components/PremiumCrownIcon";
import ScanAnimation from "@/components/ScanAnimation";
import { useFridge } from "@/contexts/FridgeContext";
import { useRewardAdOptional } from "@/contexts/RewardAdContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLocale } from "@/hooks/useLocale";
import { t } from "@/i18n";
import * as adRewardService from "@/services/adRewardService";
import * as informationStorage from "@/services/informationStorage";
import * as scanService from "@/services/scanService";
import { getUsage, type UsageResponse } from "@/services/usageApi";
import { API_URL } from "@/services/apiConfig";
import { ApiError } from "@/utils/errors";
import { getExpirySummary } from "@/utils/expiryHelpers";
import { logger } from "@/utils/logger";
import { useIsFocused } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Image } from "expo-image";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function HomeScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    openCamera?: string | string[];
  }>();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  useLocale();
  const insets = useSafeAreaInsets();
  const { items: fridgeItems, reload: reloadFridge } = useFridge();
  const [permission, requestPermission] = useCameraPermissions();
  const isFocused = useIsFocused();
  const [showCamera, setShowCamera] = useState(false);
  const [cameraViewKey, setCameraViewKey] = useState(0);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [cameraMountError, setCameraMountError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [showLoadingScreen, setShowLoadingScreen] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("");
  const [pendingPhoto, setPendingPhoto] = useState<{
    uri: string;
    base64?: string;
  } | null>(null);
  const cameraRef = useRef<any>(null);
  const cameraAutoRetryCount = useRef(0);
  const cameraRetryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const [scanUsage, setScanUsage] = useState<UsageResponse["scan"] | null>(
    null
  );
  const [hasFetchedScanUsage, setHasFetchedScanUsage] = useState(false);
  const [isPremium, setIsPremium] = useState(false);
  const [isBannerVisible, setIsBannerVisible] = useState(false);
  const [showScanLimitModal, setShowScanLimitModal] = useState(false);
  const [unreadInformationCount, setUnreadInformationCount] = useState(0);
  const [scanAdRemaining, setScanAdRemaining] = useState<{
    remaining: number;
    limit: number;
  } | null>(null);
  const rewardAd = useRewardAdOptional();

  const summary = React.useMemo(
    () => getExpirySummary(fridgeItems),
    [fridgeItems]
  );
  const totalItems = summary.total;
  const expiredItems = summary.expired;
  const urgentItems = summary.expiringSoon;
  const okItems = summary.fresh;

  useFocusEffect(
    useCallback(() => {
      reloadFridge();
      // プレミアム状態とスキャン残り回数を取得（スキャン結果から戻ったときも表示を更新）
      getUsage()
        .then((res) => {
          setIsPremium(res.scan.remaining === -1);
          setScanUsage(res.scan);
          setHasFetchedScanUsage(true);
        })
        .catch((error) => {
          logger.error("Failed to fetch usage on focus:", error);
          logger.error("API URL:", API_URL);
          logger.error("Error details:", {
            message: error instanceof Error ? error.message : String(error),
            name: error instanceof Error ? error.name : typeof error,
          });
          setHasFetchedScanUsage(true);
        });
      // リリース記念のお知らせを追加（お知らせがない場合、ログインの有無に関わらず）
      informationStorage
        .getAllInformation()
        .then((info) => {
          // リリース記念のお知らせが存在しない場合、追加
          const hasReleaseAnnouncement = info.some(
            (i) => i.id === "release_announcement"
          );
          if (!hasReleaseAnnouncement && info.length === 0) {
              informationStorage
                .addInformation({
                  id: "release_announcement",
                  type: "release",
                  title: t("home.releaseTitle"),
                  message: t("home.releaseMessage"),
                })
                .catch((error) => {
                  logger.warn("Failed to add release announcement:", error);
                });
          }
          // 未読情報数を取得
          return informationStorage.getUnreadCount();
        })
        .then(setUnreadInformationCount)
        .catch(() => {
          setUnreadInformationCount(0);
        });
    }, [reloadFridge])
  );

  // パラメータでカメラ自動起動（冷蔵庫のプラスメニュー「食材をスキャン」から遷移したときなど）
  const openCameraParam = Array.isArray(params.openCamera)
    ? params.openCamera[0]
    : params.openCamera;
  useEffect(() => {
    // openCamera は true/false だけでなく、再起動のためにユニーク値を渡すことがある
    if (openCameraParam && !showCamera) {
      handleOpenCamera();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openCameraParam]);

  // カメラ表示時に利用回数を再取得（null にリセットしない＝起動直後の一瞬の誤表示を防ぐ）
  useEffect(() => {
    if (!showCamera) return;
    let cancelled = false;
    getUsage()
      .then((res) => {
        if (!cancelled) setScanUsage(res.scan);
        if (!cancelled) setHasFetchedScanUsage(true);
      })
      .catch((error) => {
        logger.warn("Failed to refresh usage while camera is open:", error);
        if (!cancelled) setHasFetchedScanUsage(true);
      });
    return () => {
      cancelled = true;
    };
  }, [showCamera]);

  // カメラを閉じたときに保留中の再試行タイマーを解除
  useEffect(() => {
    if (!showCamera && cameraRetryTimeoutRef.current) {
      clearTimeout(cameraRetryTimeoutRef.current);
      cameraRetryTimeoutRef.current = null;
    }
  }, [showCamera]);

  // カメラがいつまでも準備完了にならない場合のフォールバック（黒画面対策）
  const CAMERA_READY_TIMEOUT_MS = 12000; // 遅い端末でも起動するよう 12 秒に延長
  useEffect(() => {
    if (!showCamera) return;
    if (isCameraReady || cameraMountError) return;

    const timeoutId = setTimeout(() => {
      if (!isCameraReady && !cameraMountError) {
        // マウントエラーと同様に 1 回だけ自動リトライ（遅延リマウントで成功することが多い）
        if (cameraAutoRetryCount.current < 1) {
          cameraAutoRetryCount.current += 1;
          retryCameraView();
          return;
        }
        setCameraMountError("Camera did not become ready (timeout)");
      }
    }, CAMERA_READY_TIMEOUT_MS);

    return () => clearTimeout(timeoutId);
  }, [showCamera, isCameraReady, cameraMountError]);

  // スキャン制限モーダル表示時に広告残り回数を取得
  useEffect(() => {
    if (showScanLimitModal) {
      if (
        scanUsage?.adUnlockRemaining !== undefined &&
        scanUsage?.adUnlockLimit !== undefined
      ) {
        setScanAdRemaining({
          remaining: scanUsage.adUnlockRemaining,
          limit: scanUsage.adUnlockLimit,
        });
      } else {
        adRewardService.getRemainingAdWatchesForScan().then(setScanAdRemaining);
      }
    } else {
      setScanAdRemaining(null);
    }
  }, [showScanLimitModal, scanUsage]);

  const openCameraView = () => {
    cameraAutoRetryCount.current = 0;
    setCameraMountError(null);
    setIsCameraReady(false);
    // 端末/OS によっては同一インスタンスの再表示で黒画面になることがあるため、毎回 remount する
    setCameraViewKey((v) => v + 1);
    setShowCamera(true);
  };

  const retryCameraView = () => {
    setCameraMountError(null);
    setIsCameraReady(false);
    if (cameraRetryTimeoutRef.current) {
      clearTimeout(cameraRetryTimeoutRef.current);
      cameraRetryTimeoutRef.current = null;
    }
    // 一度アンマウントしてから少し待ってリマウントすると、他アプリ占有やドライバの解放後に起動しやすい
    const delayMs = 500;
    cameraRetryTimeoutRef.current = setTimeout(() => {
      cameraRetryTimeoutRef.current = null;
      setCameraViewKey((v) => v + 1);
    }, delayMs);
  };

  /**
   * カメラを開く
   */
  const handleOpenCamera = async () => {
    if (!permission?.granted) {
      const { granted } = await requestPermission();
      if (!granted) {
        Alert.alert(
          t("home.cameraPermissionTitle"),
          t("home.cameraPermissionDesc")
        );
        return;
      }
    }

    // 既知の利用状況で上限到達が確定している場合はモーダルを表示
    if (
      scanUsage &&
      scanUsage.remaining === 0 &&
      (scanUsage.adUnlockRemaining ?? 0) <= 0
    ) {
      setShowScanLimitModal(true);
      return;
    }

    // カメラは即表示（利用状況チェックはバックグラウンドで更新）
    openCameraView();

    getUsage({ timeout: 2000, retries: 0 })
      .then((usage) => {
        setIsPremium(usage.scan.remaining === -1);
        setScanUsage(usage.scan);
        setHasFetchedScanUsage(true);

        // 取得結果で上限到達が分かった場合はカメラを閉じてモーダルへ
        if (
          usage.scan.remaining === 0 &&
          (usage.scan.adUnlockRemaining ?? 0) <= 0
        ) {
          setShowCamera(false);
          setShowScanLimitModal(true);
        }
      })
      .catch((error) => {
        logger.warn("Failed to refresh scan usage on camera open:", error);
        setHasFetchedScanUsage(true);
      });
  };

  /**
   * 写真を撮影 → 確認画面へ
   */
  const handleTakePicture = async () => {
    if (!cameraRef.current || isScanning || !isCameraReady) return;

    try {
      setIsScanning(true);

      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        base64: true,
        skipProcessing: false,
        shutterSound: false,
      });

      setShowCamera(false);
      setPendingPhoto({ uri: photo.uri, base64: photo.base64 });
    } catch (error: any) {
      logger.warn("Take Picture Error:", error);
      Alert.alert(t("common.error"), t("home.photoFailed"));
    } finally {
      setIsScanning(false);
    }
  };

  /**
   * 確認画面で「この写真でスキャン」を押したとき
   */
  // 撮影後の確認画面でだけ利用枠を再確認し、古い残回数のまま送信しない。
  const handleConfirmPhoto = async () => {
    if (!pendingPhoto) return;
    const { uri, base64 } = pendingPhoto;

    // 広告回数があるかどうかを確認（まだ消費しない）
    const hasReward = await adRewardService.hasPendingScanReward();

    // 通常回数で実行する場合のみ、直前に利用状況を短時間で再確認
    if (!hasReward) {
      try {
        const usage = await getUsage({ timeout: 2000, retries: 0 });
        setScanUsage(usage.scan);
        if (usage.scan.remaining === 0) {
          setShowScanLimitModal(true);
          return;
        }
      } catch (error) {
        logger.warn("Failed to verify usage before scan:", error);
      }
    }

    setPendingPhoto(null);
    handleIngredientScan(uri, base64, hasReward);
  };

  /**
   * 確認画面で「撮り直す」を押したとき
   */
  const handleRetakePhoto = () => {
    setPendingPhoto(null);
    openCameraView();
  };

  /**
   * 食材スキャン処理
   */
  const handleIngredientScan = async (
    imageUri: string,
    base64Data?: string,
    useReward = false
  ) => {
    // 広告回数を使用する場合、先に消費する（エラー時は戻す）
    let rewardConsumed = false;
    if (useReward) {
      const consumed = await adRewardService.consumePendingScanReward();
      if (consumed) {
        rewardConsumed = true;
      }
    }

    try {
      // ローディング画面を表示
      setLoadingMessage(t("home.scanningMessage"));
      setShowLoadingScreen(true);

      const result = await scanService.scanIngredients(imageUri, base64Data, {
        reward: useReward,
      });

      // スキャンが成功した場合、広告回数は既に消費済み（そのまま）

      setShowLoadingScreen(false);

      router.push({
        pathname: "/scan-result",
        params: {
          scanType: "ingredients",
          rawData: JSON.stringify(result),
        },
      });
    } catch (error: any) {
      console.log("Ingredient Scan Error:", error);
      setShowLoadingScreen(false);

      // 認識エラー時：広告で使った1回分をローカルで戻す（バックエンドは成功時のみ減算推奨）
      if (rewardConsumed) {
        await adRewardService.restorePendingScanReward();
      }

      if (error instanceof ApiError && error.statusCode === 429) {
        setShowScanLimitModal(true);
        return;
      }

      router.push({
        pathname: "/scan-result",
        params: {
          scanType: "ingredients",
          // ユーザーには技術的なエラー文言を見せない
          errorMessage: t("home.scanFailed"),
        },
      });
    }
  };

  // スキャン回数制限モーダル
  if (showScanLimitModal) {
    return (
      <View
        className={`flex-1 ${
          isDark ? "bg-background-dark" : "bg-background-light"
        }`}
      >
        <View
          className="flex-1 px-6 justify-center"
          style={{
            paddingTop: insets.top + 20,
            paddingBottom: insets.bottom + 20,
          }}
        >
          <View
            className={`rounded-3xl p-8 ${
              isDark
                ? "bg-white/10 border border-white/20"
                : "bg-white border border-gray-200"
            }`}
            style={{
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.1,
              shadowRadius: 12,
              elevation: 8,
            }}
          >
            {/* アイコン */}
            <View className="items-center mb-6">
              <View
                className="w-20 h-20 rounded-full items-center justify-center mb-4"
                style={{
                  backgroundColor: isDark
                    ? "rgba(251,191,36,0.2)"
                    : "rgba(251,191,36,0.15)",
                }}
              >
                <MaterialCommunityIcons
                  name="camera-off"
                  size={40}
                  color="#f59e0b"
                />
              </View>
              <Text
                className={`text-2xl font-bold text-center mb-2 ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
              >
                {t("home.scanLimitTitle")}
              </Text>
              <Text
                className={`text-base text-center ${
                  isDark ? "text-gray-400" : "text-gray-600"
                }`}
              >
                {t("home.scanLimitDesc")}
              </Text>
            </View>

            {/* 選択肢 */}
            <View className="gap-4 mt-6">
              {/* 広告を視聴する */}
              <TouchableOpacity
                onPress={async () => {
                  if (scanAdRemaining && scanAdRemaining.remaining <= 0) {
                    Alert.alert(
                      t("home.adDailyLimit"),
                      t("home.adDailyLimitDesc"),
                      [{ text: t("common.ok") }]
                    );
                    return;
                  }
                  if (!rewardAd) {
                    Alert.alert(
                      t("home.adNotReady"),
                      t("home.adNotReadyDesc"),
                      [{ text: t("common.ok") }]
                    );
                    return;
                  }
                  try {
                    const earned = await rewardAd.showRewardAd("scan");
                    let hasPendingReward =
                      await adRewardService.hasPendingScanReward();
                    if (!earned && !hasPendingReward) {
                      await new Promise((r) => setTimeout(r, 600));
                      hasPendingReward =
                        await adRewardService.hasPendingScanReward();
                    }
                    if (earned || hasPendingReward) {
                      setShowScanLimitModal(false);
                      getUsage().then((res) => setScanUsage(res.scan));
                      // 既に撮影済みの写真がある場合は、その写真で直接スキャンする（撮り直し不要）
                      if (pendingPhoto) {
                        const { uri, base64 } = pendingPhoto;
                        setPendingPhoto(null);
                        handleIngredientScan(uri, base64, true);
                        return;
                      }
                      openCameraView();
                    } else {
                      if (!rewardAd.isLoading && !rewardAd.isReady) {
                        Alert.alert(
                          t("home.adShowFailed"),
                          t("home.adShowFailedDesc"),
                          [{ text: t("common.ok") }]
                        );
                      }
                    }
                  } catch (error) {
                    logger.warn("Failed to show reward ad:", error);
                    Alert.alert(t("common.error"), t("home.adError"), [
                      { text: t("common.ok") },
                    ]);
                  }
                }}
                disabled={
                  scanAdRemaining !== null && scanAdRemaining.remaining <= 0
                }
                style={{
                  opacity:
                    scanAdRemaining !== null && scanAdRemaining.remaining <= 0
                      ? 0.6
                      : 1,
                }}
                className={`py-4 px-6 rounded-2xl border-2 ${
                  isDark
                    ? "bg-blue-500/20 border-blue-500/40"
                    : "bg-blue-50 border-blue-300"
                }`}
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-3 flex-1">
                    <MaterialCommunityIcons
                      name="play-circle"
                      size={28}
                      color="#3b82f6"
                    />
                    <View className="flex-1">
                      <Text
                        className={`text-lg font-bold ${
                          isDark ? "text-white" : "text-gray-900"
                        }`}
                      >
                        {t("home.watchAd")}
                        {scanAdRemaining &&
                          scanAdRemaining.remaining > 0 &&
                          t("home.watchAdRemainingToday", {
                            remaining: scanAdRemaining.remaining,
                          })}
                        {scanAdRemaining &&
                          scanAdRemaining.remaining <= 0 &&
                          t("home.watchAdLimitReached")}
                      </Text>
                      <Text
                        className={`text-sm mt-1 ${
                          isDark ? "text-gray-300" : "text-gray-600"
                        }`}
                      >
                        {t("home.watchAdDesc")}
                      </Text>
                    </View>
                  </View>
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={24}
                    color={isDark ? "#9ca3af" : "#6b7280"}
                  />
                </View>
              </TouchableOpacity>

              {/* プレミアムプランに加入 */}
              <TouchableOpacity
                onPress={() => {
                  setShowScanLimitModal(false);
                  router.push("/premium");
                }}
                className={`py-4 px-6 rounded-2xl border-2 ${
                  isDark
                    ? "bg-amber-500/20 border-amber-500/40"
                    : "bg-amber-50 border-amber-300"
                }`}
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-3 flex-1">
                    <MaterialCommunityIcons
                      name="crown"
                      size={28}
                      color="#f59e0b"
                    />
                    <View className="flex-1">
                      <Text
                        className={`text-lg font-bold ${
                          isDark ? "text-white" : "text-gray-900"
                        }`}
                      >
                        {t("home.joinPremium")}
                      </Text>
                      <Text
                        className={`text-sm mt-1 ${
                          isDark ? "text-gray-300" : "text-gray-600"
                        }`}
                      >
                        {t("home.joinPremiumScanDesc")}
                      </Text>
                    </View>
                  </View>
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={24}
                    color={isDark ? "#9ca3af" : "#6b7280"}
                  />
                </View>
              </TouchableOpacity>
            </View>

            {/* キャンセルボタン */}
            <TouchableOpacity
              onPress={() => setShowScanLimitModal(false)}
              className="mt-6 py-3 items-center"
            >
              <Text
                className={`text-base font-medium ${
                  isDark ? "text-gray-400" : "text-gray-500"
                }`}
              >
                {t("common.cancel")}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  // 撮影後の確認画面
  if (pendingPhoto) {
    return (
      <View
        className={`flex-1 ${
          isDark ? "bg-background-dark" : "bg-background-light"
        }`}
      >
        <View className="flex-1 px-4" style={{ paddingTop: insets.top + 16 }}>
          <Text
            className={`text-lg font-bold mb-3 ${
              isDark ? "text-white" : "text-gray-900"
            }`}
          >
            {t("home.photoConfirm")}
          </Text>
          <View
            className="flex-1 rounded-2xl overflow-hidden bg-black/5 mb-4"
            style={{ minHeight: 200 }}
          >
            <Image
              source={{ uri: pendingPhoto.uri }}
              style={{ flex: 1, width: "100%" }}
              contentFit="contain"
            />
          </View>
          <View className="flex-row gap-3 pb-6">
            <TouchableOpacity
              onPress={handleRetakePhoto}
              className={`flex-1 py-4 rounded-xl border-2 items-center ${
                isDark
                  ? "border-white/30 bg-white/5"
                  : "border-gray-300 bg-white"
              }`}
            >
              <MaterialCommunityIcons
                name="camera-retake"
                size={24}
                color={isDark ? "#fff" : "#374151"}
              />
              <Text
                className={`text-base font-bold mt-1 ${
                  isDark ? "text-white" : "text-gray-700"
                }`}
              >
                {t("home.retake")}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleConfirmPhoto}
              className="flex-1 py-4 rounded-xl bg-primary items-center"
            >
              <MaterialCommunityIcons
                name="check-circle"
                size={24}
                color="#111814"
              />
              <Text className="text-base font-bold mt-1 text-gray-900">
                {t("home.scanWithPhoto")}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  // ローディング画面（スキャン中アニメーション）
  if (showLoadingScreen) {
    return (
      <View
        className={`flex-1 ${
          isDark ? "bg-background-dark" : "bg-background-light"
        }`}
      >
        <View className="flex-1">
          <ScanAnimation visible message={loadingMessage} />
        </View>
        <AppBannerAd onVisibilityChange={setIsBannerVisible} />
      </View>
    );
  }

  if (showCamera) {
    return (
      <View className="flex-1 bg-black">
        <CameraView
          key={cameraViewKey}
          ref={cameraRef}
          style={{ flex: 1 }}
          facing="back"
          mode="picture"
          active={isFocused}
          onCameraReady={() => setIsCameraReady(true)}
          onMountError={(event) => {
            logger.warn("Camera mount error:", event);
            if (cameraAutoRetryCount.current < 1) {
              cameraAutoRetryCount.current += 1;
              retryCameraView();
              return;
            }
            setCameraMountError(event.message ?? "Camera mount error");
          }}
        />

        {/* CameraViewの上に絶対配置でUIを重ねる */}
        <View className="absolute inset-0" pointerEvents="box-none">
          {/* 起動中/エラー表示 */}
          {!isCameraReady && !cameraMountError && (
            <View
              className="absolute inset-0 items-center justify-center"
              pointerEvents="none"
            >
              <ActivityIndicator size="large" color="#fff" />
              <Text className="text-white text-sm mt-3 font-medium">
                {t("common.loading")}
              </Text>
            </View>
          )}

          {cameraMountError && (
            <View
              className="absolute inset-0 items-center justify-center px-6 bg-black/70"
              pointerEvents="auto"
            >
              <View className="w-full rounded-2xl bg-white p-6">
                <Text className="text-lg font-bold text-gray-900 mb-2">
                  {t("home.cameraStartFailedTitle")}
                </Text>
                <Text className="text-sm text-gray-700">
                  {t("home.cameraStartFailedDesc")}
                </Text>
                {__DEV__ ? (
                  <Text className="text-xs text-gray-500 mt-3">
                    {cameraMountError}
                  </Text>
                ) : null}
                <View className="flex-row gap-3 mt-5">
                  <TouchableOpacity
                    onPress={() => {
                      cameraAutoRetryCount.current = 0;
                      retryCameraView();
                    }}
                    className="flex-1 py-3 rounded-xl bg-primary items-center"
                  >
                    <Text className="text-gray-900 font-bold">
                      {t("common.retry")}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setShowCamera(false)}
                    className="flex-1 py-3 rounded-xl bg-gray-200 items-center"
                  >
                    <Text className="text-gray-900 font-bold">
                      {t("common.close")}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}

          {/* トップバー：タイトル・残り回数・閉じるボタン */}
          <View
            className="bg-black/50 px-4 py-3 flex-row items-center justify-between"
            pointerEvents="auto"
            style={{ paddingTop: insets.top + 12 }}
          >
            <View className="flex-1">
              <View className="flex-row items-center gap-2 flex-wrap">
                <Text className="text-white text-lg font-bold">
                  {t("home.scanTitle")}
                </Text>
                <View className="bg-white/20 rounded-full px-2.5 py-0.5">
                  <Text className="text-white text-xs font-medium">
                    {scanUsage === null
                      ? hasFetchedScanUsage
                        ? t("home.scanRemainingUnavailable")
                        : t("common.loading")
                      : scanUsage.remaining === -1
                      ? t("home.scanPremiumUnlimited")
                      : t("home.scanRemainingToday", {
                          remaining: scanUsage.remaining,
                          limit: scanUsage.limit,
                        })}
                  </Text>
                </View>
                {scanUsage !== null &&
                  scanUsage.remaining === 0 &&
                  scanUsage.adUnlockRemaining !== undefined &&
                  scanUsage.adUnlockRemaining > 0 && (
                    <View className="bg-blue-500/30 rounded-full px-2.5 py-0.5">
                      <Text className="text-white text-xs font-medium">
                        {t("home.scanAdRemaining", {
                          remaining: scanUsage.adUnlockRemaining,
                          limit: scanUsage.adUnlockLimit ?? 2,
                        })}
                      </Text>
                    </View>
                  )}
                {scanUsage !== null &&
                  scanUsage.remaining === 0 &&
                  (scanUsage.adUnlockRemaining === undefined ||
                    scanUsage.adUnlockRemaining === 0) && (
                    <TouchableOpacity
                      onPress={() => {
                        setShowCamera(false);
                        router.push("/premium");
                      }}
                      className="flex-row items-center gap-1.5 bg-primary/40 rounded-full px-3 py-1.5"
                    >
                      <Text className="text-white text-sm font-semibold">
                        {t("home.premiumAdFreeUnlimited")}
                      </Text>
                      <MaterialCommunityIcons
                        name="chevron-right"
                        size={16}
                        color="white"
                      />
                    </TouchableOpacity>
                  )}
              </View>
            </View>
            <View className="flex-row items-center gap-2">
              <TouchableOpacity
                onPress={() => router.push("/camera-tips")}
                className="bg-white/20 rounded-full px-3 py-2 flex-row items-center gap-1.5"
              >
                <MaterialCommunityIcons
                  name="lightbulb-outline"
                  size={20}
                  color="white"
                />
                <Text className="text-white text-sm font-medium">
                  {t("home.cameraTips")}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setShowCamera(false)}
                className="bg-white/20 rounded-full p-2"
              >
                <MaterialCommunityIcons name="close" size={24} color="white" />
              </TouchableOpacity>
            </View>
          </View>

          {/* ボトムコントロール */}
          <View className="absolute bottom-0 left-0 right-0 pb-8">
            {/* 撮影ボタン */}
            <View className="items-center px-6" pointerEvents="auto">
              <TouchableOpacity
                onPress={handleTakePicture}
                disabled={isScanning || !isCameraReady || !!cameraMountError}
                className={`w-20 h-20 rounded-full border-4 border-white items-center justify-center ${
                  isScanning || !isCameraReady || !!cameraMountError
                    ? "bg-gray-500"
                    : "bg-primary"
                }`}
              >
                {isScanning ? (
                  <ActivityIndicator size="large" color="#111814" />
                ) : (
                  <MaterialCommunityIcons
                    name="camera"
                    size={40}
                    color="#111814"
                  />
                )}
              </TouchableOpacity>
              <Text className="text-white text-sm font-medium mt-3">
                {isScanning
                  ? t("home.analyzing")
                  : !isCameraReady
                  ? t("common.loading")
                  : t("home.shoot")}
              </Text>
            </View>
          </View>
        </View>
      </View>
    );
  }

  return (
    <>
      <ScrollView
        className={`flex-1 ${
          isDark ? "bg-background-dark" : "bg-background-light"
        }`}
        contentContainerStyle={{
          paddingBottom: (isBannerVisible ? APP_BANNER_HEIGHT : 0) + 24,
        }}
      >
        {/* Top App Bar */}
        <View
          className={`px-4 pb-4 ${isDark ? "bg-background-dark" : "bg-white"}`}
          style={{ paddingTop: insets.top + (isPremium ? 12 : 6) }}
        >
          {/* Premium 利用中（余白を確保して見切れ防止） */}
          {isPremium && (
            <View className="flex-row items-center justify-center mb-3 mt-1">
              <View
                className="px-3 py-1.5 rounded-full flex-row items-center"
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
                  size={14}
                  color={isDark ? "#fcd34d" : "#b45309"}
                />
                <Text
                  className={`ml-1.5 text-xs font-extrabold ${
                    isDark ? "text-amber-300" : "text-amber-700"
                  }`}
                >
                  {t("common.premiumInUse")}
                </Text>
              </View>
            </View>
          )}
          <View className="flex-row items-center">
            {/* 左: プレミアム遷移 */}
            <TouchableOpacity
              onPress={() => router.push("/premium")}
              className="w-11 h-11 items-center justify-center flex-shrink-0 rounded-xl"
              style={{
                backgroundColor: isDark
                  ? "rgba(251,191,36,0.25)"
                  : "rgba(251,191,36,0.2)",
                borderWidth: 2,
                borderColor: "rgba(251,191,36,0.5)",
              }}
            >
              <PremiumCrownIcon size={24} isDark={isDark} />
            </TouchableOpacity>
            {/* 中央: タイトル */}
            <View className="flex-1 items-center justify-center px-2 min-w-0">
              <Text
                className={`text-2xl font-bold ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
              >
                {t("home.title")}
              </Text>
            </View>
            {/* 右上: 情報（お知らせ） */}
            <TouchableOpacity
              onPress={() => router.push("/information")}
              className={`w-10 h-10 rounded-full items-center justify-center ml-2 flex-shrink-0 relative ${
                isDark ? "bg-white/10" : "bg-gray-100"
              }`}
            >
              <MaterialCommunityIcons
                name="information-outline"
                size={22}
                color={isDark ? "white" : "#111814"}
              />
              {unreadInformationCount > 0 && (
                <View className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-primary items-center justify-center border-2 border-white">
                  <Text className="text-white text-xs font-bold">
                    {unreadInformationCount > 9 ? "9+" : unreadInformationCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Hero Section: Scan Options */}
        <View className="px-4 py-6">
          <View className="gap-3">
            {/* 食材スキャン */}
            <TouchableOpacity
              onPress={() => handleOpenCamera()}
              className="relative rounded-xl bg-primary p-6 shadow-lg active:scale-95"
            >
              <View className="flex-row items-center gap-4">
                <View className="w-16 h-16 rounded-full bg-white items-center justify-center shadow-md">
                  <MaterialCommunityIcons
                    name="camera"
                    size={32}
                    color="#2bee7c"
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-xl font-bold text-gray-900 mb-1">
                    {t("home.scanIngredients")}
                  </Text>
                  <Text className="text-sm font-medium text-gray-900/70">
                    {t("home.scanDesc")}
                  </Text>
                </View>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={28}
                  color="#111814"
                />
              </View>
            </TouchableOpacity>

            {/* 手動登録ボタン */}
            <TouchableOpacity
              onPress={() => router.push("/add-item")}
              className={`mt-3 p-4 rounded-2xl border ${
                isDark
                  ? "bg-white/10 border-white/20"
                  : "bg-white border-gray-300"
              }`}
            >
              <View className="flex-row items-center gap-4">
                <View className="w-16 h-16 rounded-full bg-blue-500/20 items-center justify-center">
                  <MaterialCommunityIcons
                    name="pencil-plus"
                    size={32}
                    color="#3b82f6"
                  />
                </View>
                <View className="flex-1">
                  <Text
                    className={`text-xl font-bold mb-1 ${
                      isDark ? "text-white" : "text-gray-900"
                    }`}
                  >
                    {t("home.manualAdd")}
                  </Text>
                  <Text
                    className={`text-sm font-medium ${
                      isDark ? "text-gray-400" : "text-gray-600"
                    }`}
                  >
                    {t("home.manualAddDesc")}
                  </Text>
                </View>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={28}
                  color={isDark ? "#fff" : "#111814"}
                />
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* Inventory Summary Card */}
        <View className="p-4">
          <View
            className={`rounded-xl shadow-lg p-5 ${
              isDark
                ? "bg-white/5 border border-white/10"
                : "bg-white border border-gray-100"
            }`}
          >
            {/* タイトル */}
            <View className="flex-row items-center gap-2 mb-4">
              <MaterialCommunityIcons name="fridge" size={24} color="#2bee7c" />
              <Text
                className={`text-xl font-bold ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
              >
                {t("home.fridgeSummary")}
              </Text>
            </View>

            {/* 統計情報 */}
            {totalItems === 0 ? (
              <View className="py-4">
                <Text
                  className={`text-center text-sm ${
                    isDark ? "text-gray-400" : "text-gray-600"
                  }`}
                >
                  {t("home.noItems")}
                </Text>
              </View>
            ) : (
              <View className="gap-3 mb-4">
                {/* 期限切れ */}
                {expiredItems > 0 && (
                  <View className="flex-row items-center justify-between px-3 py-2.5 bg-red-500/10 rounded-lg">
                    <View className="flex-row items-center gap-2">
                      <MaterialCommunityIcons
                        name="alert-circle"
                        size={20}
                        color="#ef4444"
                      />
                      <Text className="text-red-600 font-bold text-sm">
                        {t("home.expired")}
                      </Text>
                    </View>
                    <Text className="text-red-600 font-bold text-lg">
                      {`${expiredItems}${t("common.items")}`}
                    </Text>
                  </View>
                )}

                {/* 期限間近 */}
                {urgentItems > 0 && (
                  <View className="flex-row items-center justify-between px-3 py-2.5 bg-orange-500/10 rounded-lg">
                    <View className="flex-row items-center gap-2">
                      <MaterialCommunityIcons
                        name="clock-alert"
                        size={20}
                        color="#f97316"
                      />
                      <Text className="text-orange-600 font-bold text-sm">
                        {t("home.expiringSoon")}
                      </Text>
                    </View>
                    <Text className="text-orange-600 font-bold text-lg">
                      {`${urgentItems}${t("common.items")}`}
                    </Text>
                  </View>
                )}

                {/* 余裕あり */}
                {okItems > 0 && (
                  <View className="flex-row items-center justify-between px-3 py-2.5 bg-green-500/10 rounded-lg">
                    <View className="flex-row items-center gap-2">
                      <MaterialCommunityIcons
                        name="check-circle"
                        size={20}
                        color="#22c55e"
                      />
                      <Text className="text-green-600 font-bold text-sm">
                        {t("home.fresh")}
                      </Text>
                    </View>
                    <Text className="text-green-600 font-bold text-lg">
                      {`${okItems}${t("common.items")}`}
                    </Text>
                  </View>
                )}
              </View>
            )}

            {/* すべて見るボタン */}
            <TouchableOpacity
              onPress={() => router.push("/(tabs)/fridge")}
              className="bg-primary rounded-lg py-3 items-center"
            >
              <View className="flex-row items-center gap-2">
                <Text className="text-gray-900 font-bold text-base">
                  {t("common.viewAll")}
                </Text>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={20}
                  color="#111814"
                />
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* AI Recipes Banner - 目玉機能 */}
        <View className="px-4 py-4">
          <TouchableOpacity
            onPress={() => router.push("/(tabs)/recipes")}
            activeOpacity={0.8}
            className={`rounded-2xl border-2 ${
              isDark
                ? "bg-primary/10 border-primary/30"
                : "bg-primary/10 border-primary/40"
            }`}
            style={{
              shadowColor: "#2bee7c",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.2,
              shadowRadius: 12,
              elevation: 6,
            }}
          >
            <View className="p-6">
              <View className="flex-row items-center justify-between mb-4">
                <View className="flex-row items-center gap-4 flex-1">
                  <View className="w-14 h-14 rounded-2xl bg-primary items-center justify-center">
                    <MaterialCommunityIcons
                      name="chef-hat"
                      size={28}
                      color="#111814"
                    />
                  </View>
                  <View className="flex-1">
                    <Text
                      className={`text-xl font-bold mb-1 ${
                        isDark ? "text-white" : "text-gray-900"
                      }`}
                    >
                      {t("home.aiRecipeSuggest")}
                    </Text>
                    <Text
                      className={`text-sm ${
                        isDark ? "text-gray-300" : "text-gray-700"
                      }`}
                    >
                      {t("home.aiRecipeDesc")}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={28}
                  color="#2bee7c"
                />
              </View>
              <View
                className={`flex-row items-center gap-2 px-3 py-2.5 rounded-lg ${
                  isDark ? "bg-yellow-500/10" : "bg-yellow-50"
                }`}
              >
                <MaterialCommunityIcons
                  name="lightbulb-on"
                  size={18}
                  color="#fbbf24"
                />
                <Text
                  className={`text-sm font-medium flex-1 ${
                    isDark ? "text-gray-300" : "text-gray-800"
                  }`}
                >
                  {t("home.aiRecipeHint")}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        </View>

        <View className="h-8" />
      </ScrollView>
      <AppBannerAd onVisibilityChange={setIsBannerVisible} />
    </>
  );
}
