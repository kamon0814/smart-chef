/**
 * Recipes Screen
 * AIレシピ一覧画面
 */

import { APP_BANNER_HEIGHT, AppBannerAd } from "@/components/ads/BannerAd";
import { useLocale } from "@/hooks/useLocale";
import { t } from "@/i18n";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ConfirmDialog from "../../components/ConfirmDialog";
import CookingAnimation from "../../components/CookingAnimation";
import Toast from "../../components/Toast";
import { useAuth } from "../../contexts/AuthContext";
import { useFridge } from "../../contexts/FridgeContext";
import { useRewardAdOptional } from "../../contexts/RewardAdContext";
import { useColorScheme } from "../../hooks/use-color-scheme";
import * as adRewardService from "../../services/adRewardService";
import * as notificationService from "../../services/notificationService";
import * as recipeService from "../../services/recipeService";
import { trackRecipeGenerationSuccessAndMaybePrompt } from "../../services/reviewPromptService";
import * as savedRecipesApi from "../../services/savedRecipesApi";
import * as storage from "../../services/storage";
import { getUsage, type UsageItem } from "../../services/usageApi";
import { Recipe, RecipeDetail } from "../../types";
import { SAVED_RECIPES_LIMITS } from "../../utils/constants";
import { ApiError, NetworkError, TimeoutError } from "../../utils/errors";
import { logger } from "../../utils/logger";
import { calculateTotalTime } from "../../utils/recipeHelpers";

type TabType = "generated" | "saved";

type UsageItemWithAds = UsageItem & {
  adUnlockRemaining?: number;
  adUnlockLimit?: number;
};

function isRecoverableNetworkError(error: unknown): boolean {
  if (error instanceof NetworkError || error instanceof TimeoutError) {
    return true;
  }

  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    return (
      message.includes("network") ||
      message.includes("timeout") ||
      message.includes("timed out")
    );
  }

  return false;
}

export default function RecipesScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  useLocale();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { items: fridgeItems } = useFridge();

  const [activeTab, setActiveTab] = useState<TabType>("generated");
  const [generatedRecipes, setGeneratedRecipes] = useState<Recipe[]>([]);
  const [savedRecipes, setSavedRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<"success" | "error">("success");
  const [completeToken, setCompleteToken] = useState(0);
  const [showSaveToast, setShowSaveToast] = useState(false);
  const [savedRecipeName, setSavedRecipeName] = useState("");
  const [optimisticSavedTitles, setOptimisticSavedTitles] = useState<
    Record<string, boolean>
  >({});
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [recipeToDelete, setRecipeToDelete] = useState<string | null>(null);
  const [isDeletingSaved, setIsDeletingSaved] = useState(false);
  const [recipeUsage, setRecipeUsage] = useState<UsageItemWithAds | null>(null);
  const [showRecipeLimitModal, setShowRecipeLimitModal] = useState(false);
  const [recipeAdRemaining, setRecipeAdRemaining] = useState<{
    remaining: number;
    limit: number;
  } | null>(null);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedServings, setSelectedServings] = useState<number | null>(null);
  const [isBannerVisible, setIsBannerVisible] = useState(false);
  const rewardAd = useRewardAdOptional();

  const recipeCategories = [
    { id: "breakfast", label: t("recipes.breakfast"), icon: "weather-sunny" },
    { id: "lunch", label: t("recipes.lunch"), icon: "weather-partly-cloudy" },
    { id: "dinner", label: t("recipes.dinner"), icon: "weather-night" },
    { id: "dessert", label: t("recipes.dessert"), icon: "cupcake" },
    { id: "snack", label: t("recipes.snack"), icon: "beer" },
    { id: "other", label: t("recipes.otherCategory"), icon: "food" },
  ];

  const ingredientCount = fridgeItems.length;
  const isPremiumUser = recipeUsage?.remaining === -1;
  const canGenerateByWatchingAd =
    !isPremiumUser &&
    recipeUsage?.remaining === 0 &&
    (recipeUsage?.adUnlockRemaining ?? 0) > 0;

  const loadSavedRecipes = useCallback(async () => {
    try {
      if (isAuthenticated) {
        const saved = await savedRecipesApi.getSavedRecipes();
        setSavedRecipes(saved);
      } else {
        const saved = await storage.RecipeStorage.getAll();
        setSavedRecipes(saved);
      }
    } catch (error) {
      logger.warn("Failed to load saved recipes:", error);
      if (isAuthenticated && isRecoverableNetworkError(error)) {
        try {
          const localSaved = await storage.RecipeStorage.getAll();
          setSavedRecipes(localSaved);
        } catch (fallbackError) {
          logger.warn("Failed to load local saved recipes fallback:", fallbackError);
        }
      }
    }
  }, [isAuthenticated]);

  useEffect(() => {
    notificationService.requestNotificationPermissions();
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSavedRecipes();
    }, [loadSavedRecipes])
  );

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      getUsage()
        .then((res) => {
          if (!cancelled) setRecipeUsage(res.recipe as UsageItemWithAds);
        })
        .catch(() => {
          if (!cancelled) setRecipeUsage(null);
        });
      return () => {
        cancelled = true;
      };
    }, [])
  );

  // レシピ制限モーダル表示時に広告残り回数を取得
  useEffect(() => {
    if (showRecipeLimitModal) {
      if (
        recipeUsage?.adUnlockRemaining !== undefined &&
        recipeUsage?.adUnlockLimit !== undefined
      ) {
        setRecipeAdRemaining({
          remaining: recipeUsage.adUnlockRemaining,
          limit: recipeUsage.adUnlockLimit,
        });
      } else {
        adRewardService
          .getRemainingAdWatchesForRecipe()
          .then(setRecipeAdRemaining);
      }
    } else {
      setRecipeAdRemaining(null);
    }
  }, [showRecipeLimitModal, recipeUsage]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadSavedRecipes();
    try {
      const usage = await getUsage();
      setRecipeUsage(usage.recipe as UsageItemWithAds);
    } catch {
      // usage fetch failure should not block pull-to-refresh UX
    }
    setRefreshing(false);
  }, [loadSavedRecipes]);

  /**
   * レシピ生成ボタンを押したとき（カテゴリー選択モーダルを表示）
   */
  const handleGenerateRecipeClick = async () => {
    if (fridgeItems.length === 0) {
      setToastMessage(t("recipes.addToFridgeFirst"));
      setToastType("error");
      setShowToast(true);
      return;
    }

    // 0時またぎ等で表示が古い可能性があるため、判定前に最新の利用状況を取得
    let latestRecipeUsage = recipeUsage;
    try {
      const usage = await getUsage();
      latestRecipeUsage = usage.recipe as UsageItemWithAds;
      setRecipeUsage(latestRecipeUsage);
    } catch {
      // 失敗時は直近状態でフォールバック
    }

    // 本日の上限に達している場合はモーダルを表示（リワード保有時は除く）
    const hasPendingReward = await adRewardService.hasPendingRecipeReward();
    const isPremiumNow = latestRecipeUsage?.remaining === -1;
    if (!isPremiumNow && latestRecipeUsage?.remaining === 0 && !hasPendingReward) {
      setShowRecipeLimitModal(true);
      return;
    }

    // カテゴリー選択モーダルを表示
    setShowCategoryModal(true);
  };

  /**
   * モーダルで選択した設定でレシピを生成
   */
  const handleGenerateRecipe = async () => {
    // リワードを使う場合は先に消費する（エラー時は戻す）
    const useReward = await adRewardService.consumePendingRecipeReward();
    let rewardConsumed = useReward;
    let success = false;

    try {
      setShowCategoryModal(false);
      setCompleteToken(0);
      setLoading(true);

      // 食材リスト（賞味期限情報付き）を作成
      const ingredientsWithExpiry = fridgeItems.map((item) => {
        if (!item.expiry) {
          // 賞味期限未設定の場合は最後に配置（優先度最低）
          return {
            name: item.name,
            expiryDays: 999999,
          };
        }
        const now = new Date();
        const expiryDate = new Date(item.expiry);
        const daysUntilExpiry = Math.ceil(
          (expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
        );
        return {
          name: item.name,
          expiryDays: daysUntilExpiry,
        };
      });

      // 賞味期限が近い順にソート（未設定は最後）
      ingredientsWithExpiry.sort((a, b) => a.expiryDays - b.expiryDays);

      // 食材名のリストを作成（賞味期限が近い順）
      const ingredients = ingredientsWithExpiry.map((item) => item.name);

      // カテゴリー名を日本語に変換
      const categoryLabel = selectedCategory
        ? recipeCategories.find((c) => c.id === selectedCategory)?.label
        : undefined;

      // preferencesを構築
      const preferences: {
        servings?: number;
      } = {};
      if (selectedServings) {
        preferences.servings = selectedServings;
      }

      const newRecipes = await recipeService.suggestRecipes(ingredients, 2, {
        reward: useReward,
        category: categoryLabel,
        preferences:
          Object.keys(preferences).length > 0 ? preferences : undefined,
      });

      // レスポンスが配列でない場合や空の場合の処理
      const recipes = Array.isArray(newRecipes) ? newRecipes : [];

      if (recipes.length === 0) {
        // レシピが生成されなかった場合、広告回数を戻す
        if (rewardConsumed) {
          await adRewardService.restorePendingRecipeReward();
        }
        setToastMessage(t("recipes.generateFailed"));
        setToastType("error");
        setShowToast(true);
        return;
      }

      // レシピ生成が成功した場合、広告回数は既に消費済み（そのまま）

      setGeneratedRecipes(recipes);
      setActiveTab("generated");
      setToastMessage(t("recipes.generatedCount", { count: recipes.length }));
      setToastType("success");
      setShowToast(true);
      getUsage().then((res) => setRecipeUsage(res.recipe));
      success = true;
      setCompleteToken((v) => v + 1);
      void trackRecipeGenerationSuccessAndMaybePrompt();
    } catch (error: any) {
      logger.warn("Recipe generation error:", error);
      // エラーが発生した場合、広告回数を戻す
      if (rewardConsumed) {
        await adRewardService.restorePendingRecipeReward();
      }
      if (error instanceof ApiError && error.statusCode === 429) {
        setShowRecipeLimitModal(true);
      } else {
        setToastMessage(error.message || t("recipes.generateFailed"));
        setToastType("error");
        setShowToast(true);
      }
    } finally {
      if (success) {
        setTimeout(() => setLoading(false), 400);
      } else {
        setLoading(false);
      }
      // モーダルを閉じて選択状態をリセット
      setShowCategoryModal(false);
      setSelectedCategory(null);
      setSelectedServings(null);
    }
  };

  /**
   * レシピを保存
   */
  const handleSaveRecipe = async (
    recipe: Recipe & { ingredients?: any[]; steps?: any[]; tips?: string[] }
  ) => {
    const recipeTitle = recipe.title;

    try {
      const limit = isPremiumUser
        ? SAVED_RECIPES_LIMITS.premium
        : SAVED_RECIPES_LIMITS.free;
      const inFlightSaves = Object.keys(optimisticSavedTitles).length;
      if (savedRecipes.length + inFlightSaves >= limit) {
        Alert.alert(
          t("recipes.saveLimitReached"),
          isPremiumUser
            ? t("recipes.saveLimitPremiumDesc", {
                limit: SAVED_RECIPES_LIMITS.premium,
              })
            : t("recipes.saveLimitFreeDesc", {
                free: SAVED_RECIPES_LIMITS.free,
                premium: SAVED_RECIPES_LIMITS.premium,
              }),
          isPremiumUser
            ? [{ text: t("common.ok"), style: "cancel" }]
            : [
                { text: t("common.ok"), style: "cancel" },
                {
                  text: t("recipes.viewPremium"),
                  onPress: () => router.push("/premium"),
                },
              ]
        );
        return;
      }

      // 体感速度改善: アイコンは即時反映（保存失敗時は戻す）
      setOptimisticSavedTitles((prev) => ({ ...prev, [recipeTitle]: true }));

      if (isAuthenticated) {
        const detail: RecipeDetail = {
          ...recipe,
          ingredients: recipe.ingredients ?? [],
          steps: recipe.steps ?? [],
          tips: recipe.tips,
          savedAt: new Date().toISOString(),
          aiGenerated: recipe.aiGenerated ?? true,
        };
        const saved = await savedRecipesApi.saveRecipe(detail);
        setSavedRecipes((prev) => {
          const next = [
            saved,
            ...prev.filter(
              (r) =>
                String(r.id) !== String(saved.id) && r.title !== saved.title
            ),
          ];
          return next;
        });
      } else {
        const recipeToSave: Recipe = {
          ...recipe,
          savedAt: new Date().toISOString(),
          aiGenerated: true,
        };
        await storage.RecipeStorage.add(recipeToSave);
        setSavedRecipes((prev) => {
          const next = [
            recipeToSave,
            ...prev.filter((r) => r.title !== recipeToSave.title),
          ];
          return next;
        });
      }

      setSavedRecipeName(recipeTitle);
      setShowSaveToast(true);
    } catch (error: any) {
      logger.error("Failed to save recipe:", error);
      logger.error("Error details:", {
        message: error instanceof Error ? error.message : String(error),
        name: error instanceof Error ? error.name : typeof error,
        statusCode: error instanceof ApiError ? error.statusCode : undefined,
      });
      // 保存に失敗した場合は即時反映を戻す
      setOptimisticSavedTitles((prev) => {
        const next = { ...prev };
        delete next[recipeTitle];
        return next;
      });
      if (error instanceof ApiError && error.statusCode === 429) {
        Alert.alert(
          t("recipes.saveLimitReached"),
          t("recipes.saveLimitFreeDesc", {
            free: SAVED_RECIPES_LIMITS.free,
            premium: SAVED_RECIPES_LIMITS.premium,
          }),
          [
            { text: t("common.ok"), style: "cancel" },
            {
              text: t("recipes.viewPremium"),
              onPress: () => router.push("/premium"),
            },
          ]
        );
      } else {
        setToastMessage(t("recipes.saveFailed"));
        setToastType("error");
        setShowToast(true);
      }
    } finally {
      // 成功時は savedRecipes 側が更新されるので、楽観フラグだけ掃除する
      setOptimisticSavedTitles((prev) => {
        if (!prev[recipeTitle]) return prev;
        const next = { ...prev };
        delete next[recipeTitle];
        return next;
      });
    }
  };

  /**
   * レシピを削除
   */
  const handleDeleteRecipe = async (id: string) => {
    setRecipeToDelete(id);
    setShowDeleteDialog(true);
  };

  /**
   * 削除確認後の処理
   */
  const confirmDeleteRecipe = async () => {
    if (!recipeToDelete) return;
    if (isDeletingSaved) return;

    setIsDeletingSaved(true);
    // 体感速度改善: 先にダイアログを閉じ、一覧からも即反映する（APIは裏で処理）
    setShowDeleteDialog(false);
    const deletingId = recipeToDelete;
    setRecipeToDelete(null);
    const prevSaved = savedRecipes;
    setSavedRecipes((prev) => prev.filter((r) => r.id !== deletingId));
    try {
      if (isAuthenticated) {
        await savedRecipesApi.unsaveRecipe(deletingId);
      } else {
        await storage.RecipeStorage.remove(deletingId);
      }
      setToastMessage(t("recipes.recipeDeleted"));
      setToastType("success");
      setShowToast(true);
    } catch (error) {
      logger.warn("Failed to delete recipe:", error);
      setSavedRecipes(prevSaved);
      setToastMessage(t("recipes.deleteFailed"));
      setToastType("error");
      setShowToast(true);
    } finally {
      setIsDeletingSaved(false);
    }
  };

  /**
   * レシピが既に保存されているかチェック
   */
  const isRecipeSaved = (recipeTitle: string): boolean => {
    return !!optimisticSavedTitles[recipeTitle] || savedRecipes.some((r) => r.title === recipeTitle);
  };

  /**
   * レシピ詳細へ遷移
   */
  const handleRecipePress = (recipe: Recipe) => {
    const saved = isRecipeSaved(recipe.title);
    router.push({
      pathname: "/recipe-detail",
      params: { recipeData: JSON.stringify(recipe), isSaved: saved ? "1" : "0" },
    });
  };

  // レシピ生成回数制限モーダル
  if (showRecipeLimitModal) {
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
                  name="chef-hat"
                  size={40}
                  color="#f59e0b"
                />
              </View>
              <Text
                className={`text-2xl font-bold text-center mb-2 ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
              >
                {t("recipes.recipeLimitTitle")}
              </Text>
              <Text
                className={`text-base text-center ${
                  isDark ? "text-gray-400" : "text-gray-600"
                }`}
              >
                {t("recipes.recipeLimitDesc")}
              </Text>
            </View>

            <View className="gap-4 mt-6">
              <TouchableOpacity
                onPress={async () => {
                  if (recipeAdRemaining && recipeAdRemaining.remaining <= 0) {
                    Alert.alert(
                      t("recipes.dailyLimitReached"),
                      t("recipes.adDailyLimitDesc"),
                      [{ text: t("common.ok") }]
                    );
                    return;
                  }
                  if (!rewardAd) {
                    Alert.alert(
                      t("recipes.adNotReady"),
                      t("recipes.adNotReadyDesc"),
                      [{ text: t("common.ok") }]
                    );
                    return;
                  }
                  try {
                    const earned = await rewardAd.showRewardAd("recipe");
                    let hasPendingReward =
                      await adRewardService.hasPendingRecipeReward();
                    // 広告クローズと報酬イベントの順序差で false になることがあるため、少し待って再確認
                    if (!earned && !hasPendingReward) {
                      await new Promise((r) => setTimeout(r, 600));
                      hasPendingReward =
                        await adRewardService.hasPendingRecipeReward();
                    }

                    if (earned || hasPendingReward) {
                      setShowRecipeLimitModal(false);
                      getUsage().then((res) =>
                        setRecipeUsage(res.recipe as UsageItemWithAds)
                      );
                      // 制限モーダルを閉じた次フレームでカテゴリ選択モーダルを開く
                      setTimeout(() => {
                        setShowCategoryModal(true);
                      }, 0);
                    } else {
                      if (!rewardAd.isLoading && !rewardAd.isReady) {
                        Alert.alert(
                          t("recipes.adShowFailed"),
                          t("recipes.adShowFailedDesc"),
                          [{ text: t("common.ok") }]
                        );
                      }
                    }
                  } catch (error) {
                    logger.warn("[Recipe] Failed to show reward ad:", error);
                    Alert.alert(t("common.error"), t("recipes.adError"), [
                      { text: t("common.ok") },
                    ]);
                  }
                }}
                disabled={
                  recipeAdRemaining !== null && recipeAdRemaining.remaining <= 0
                }
                style={{
                  opacity:
                    recipeAdRemaining !== null &&
                    recipeAdRemaining.remaining <= 0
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
                        {t("recipes.watchAd")}
                        {recipeAdRemaining &&
                          recipeAdRemaining.remaining > 0 &&
                          t("recipes.watchAdRemainingToday", {
                            remaining: recipeAdRemaining.remaining,
                          })}
                        {recipeAdRemaining &&
                          recipeAdRemaining.remaining <= 0 &&
                          t("recipes.watchAdLimitReached")}
                      </Text>
                      <Text
                        className={`text-sm mt-1 ${
                          isDark ? "text-gray-300" : "text-gray-600"
                        }`}
                      >
                        {t("recipes.watchAdRecipeDesc")}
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

              <TouchableOpacity
                onPress={() => {
                  setShowRecipeLimitModal(false);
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
                        {t("recipes.joinPremium")}
                      </Text>
                      <Text
                        className={`text-sm mt-1 ${
                          isDark ? "text-gray-300" : "text-gray-600"
                        }`}
                      >
                        {t("recipes.joinPremiumRecipeDesc")}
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

            <TouchableOpacity
              onPress={() => setShowRecipeLimitModal(false)}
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

  return (
    <View
      className={`flex-1 ${
        isDark ? "bg-background-dark" : "bg-background-light"
      }`}
    >
      {/* Top Navigation Bar */}
      <View
        className={`pb-2 border-b ${
          isDark
            ? "bg-background-dark border-white/10"
            : "bg-white border-gray-200"
        }`}
        style={{ paddingTop: insets.top + 12 }}
      >
        <View className="px-4 mb-4">
          <View className="flex-row items-center mb-3">
            <View className="w-10" />
            <Text
              className={`text-2xl font-bold flex-1 text-center ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("recipes.title")}
            </Text>
            <TouchableOpacity
              onPress={() => router.push("/recipe-generation-info")}
              className={`w-10 h-10 rounded-full items-center justify-center ${
                isDark ? "bg-white/10" : "bg-gray-100"
              }`}
            >
              <MaterialCommunityIcons
                name="help-circle-outline"
                size={24}
                color={isDark ? "#60a5fa" : "#3b82f6"}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* タブ */}
        <View className="flex-row px-4 gap-2">
          <TouchableOpacity
            onPress={() => setActiveTab("generated")}
            className={`flex-1 py-3 rounded-t-lg ${
              activeTab === "generated"
                ? "bg-primary"
                : isDark
                ? "bg-white/5"
                : "bg-gray-100"
            }`}
          >
            <Text
              className={`text-center font-bold ${
                activeTab === "generated"
                  ? "text-gray-900"
                  : isDark
                  ? "text-gray-400"
                  : "text-gray-600"
              }`}
            >
              {t("recipes.generatedTab")} ({generatedRecipes.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setActiveTab("saved")}
            className={`flex-1 py-3 rounded-t-lg ${
              activeTab === "saved"
                ? "bg-primary"
                : isDark
                ? "bg-white/5"
                : "bg-gray-100"
            }`}
          >
            <Text
              className={`text-center font-bold ${
                activeTab === "saved"
                  ? "text-gray-900"
                  : isDark
                  ? "text-gray-400"
                  : "text-gray-600"
              }`}
            >
              {t("recipes.savedTab")} ({savedRecipes.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Content */}
      <ScrollView
        className="flex-1"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={{
          paddingBottom: (isBannerVisible ? APP_BANNER_HEIGHT : 0) + 24,
        }}
      >
        {/* 保存上限の表示（保存済みタブ） */}
        {activeTab === "saved" && (
          <View className="px-4 pt-3">
            <View
              className={`rounded-2xl p-3 border ${
                isDark
                  ? "bg-white/5 border-white/10"
                  : "bg-white border-gray-200"
              }`}
            >
              <View>
                <Text
                  className={`text-sm font-extrabold ${
                    isDark ? "text-gray-200" : "text-gray-800"
                  }`}
                >
                  {t("recipes.savedRecipes")}
                </Text>
                <Text
                  className={`mt-1 text-xl font-extrabold ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {savedRecipes.length}
                  <Text
                    className={`text-sm font-bold ${
                      isDark ? "text-gray-300" : "text-gray-600"
                    }`}
                  >
                    {" "}
                    /
                    {isPremiumUser
                      ? SAVED_RECIPES_LIMITS.premium
                      : SAVED_RECIPES_LIMITS.free}
                  </Text>
                </Text>
                <Text
                  className={`mt-0.5 text-xs ${
                    isDark ? "text-gray-300" : "text-gray-600"
                  }`}
                >
                  {isPremiumUser
                    ? t("recipes.saveLimitPremiumDesc", {
                        limit: SAVED_RECIPES_LIMITS.premium,
                      })
                    : t("recipes.savedLimitFree", {
                        limit: SAVED_RECIPES_LIMITS.free,
                      })}
                </Text>
              </View>

              {/* progress */}
              {(() => {
                const limit = isPremiumUser
                  ? SAVED_RECIPES_LIMITS.premium
                  : SAVED_RECIPES_LIMITS.free;
                const pct = Math.max(
                  0,
                  Math.min(1, savedRecipes.length / Math.max(1, limit))
                );
                return (
                  <View className="mt-3">
                    <View
                      className={`h-2 rounded-full overflow-hidden ${
                        isDark ? "bg-white/10" : "bg-gray-100"
                      }`}
                    >
                      <View
                        style={{
                          width: `${pct * 100}%`,
                          height: "100%",
                          backgroundColor: isPremiumUser
                            ? "#f59e0b"
                            : "#2bee7c",
                        }}
                      />
                    </View>
                    {!isPremiumUser && (
                      <TouchableOpacity
                        onPress={() => router.push("/premium")}
                        className={`mt-3 flex-row items-center justify-center gap-2 py-2.5 rounded-xl border ${
                          isDark
                            ? "bg-amber-500/20 border-amber-400/40"
                            : "bg-amber-500/15 border-amber-500/30"
                        }`}
                        activeOpacity={0.85}
                      >
                        <MaterialCommunityIcons
                          name="crown"
                          size={18}
                          color={isDark ? "#fcd34d" : "#b45309"}
                        />
                        <Text
                          className={`text-sm font-extrabold ${
                            isDark ? "text-amber-300" : "text-amber-700"
                          }`}
                        >
                          {t("recipes.premiumSaveMore", {
                            limit: SAVED_RECIPES_LIMITS.premium,
                          })}
                        </Text>
                        <MaterialCommunityIcons
                          name="chevron-right"
                          size={18}
                          color={isDark ? "#fcd34d" : "#b45309"}
                        />
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })()}
            </View>
          </View>
        )}
        {/* 生成中でも保存済みタブでは一覧を表示。CookingAnimationは常にマウントしてプログレスバーを維持 */}
        {loading && (
          <View
            style={{
              flex: activeTab === "generated" ? 1 : 0,
              minHeight: activeTab === "generated" ? undefined : 0,
              opacity: activeTab === "generated" ? 1 : 0,
              position: activeTab === "saved" ? "absolute" : "relative",
              left: activeTab === "saved" ? -10000 : 0,
              width: activeTab === "saved" ? 1 : undefined,
              height: activeTab === "saved" ? 1 : undefined,
              pointerEvents: activeTab === "generated" ? "auto" : "none",
            }}
          >
            <CookingAnimation visible={loading} completeToken={completeToken} />
          </View>
        )}
        {activeTab === "saved" ? (
          /* 保存済みタブ：生成中でも一覧を表示 */
          savedRecipes.length === 0 ? (
            <View className="flex-1 items-center justify-center py-20 px-6">
              <View className="w-24 h-24 rounded-full bg-primary/10 items-center justify-center mb-6">
                <MaterialCommunityIcons
                  name="bookmark-outline"
                  size={48}
                  color="#2bee7c"
                />
              </View>
              <Text
                className={`text-xl font-bold mb-3 text-center ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
              >
                {t("recipes.noSavedRecipes")}
              </Text>
              <Text
                className={`text-base text-center ${
                  isDark ? "text-gray-400" : "text-gray-600"
                }`}
              >
                {t("recipes.noSavedDesc")}
              </Text>
            </View>
          ) : (
            <View className="p-4">
              {savedRecipes.map((recipe, index) => (
                <TouchableOpacity
                  key={`${recipe.id}-${index}`}
                  onPress={() => handleRecipePress(recipe)}
                  className={`mb-4 rounded-xl overflow-hidden border ${
                    isDark
                      ? "bg-white/5 border-white/10"
                      : "bg-white border-gray-200"
                  }`}
                >
                  <View className="p-4">
                    <View className="flex-row items-start justify-between mb-2">
                      <Text
                        className={`text-xl font-bold flex-1 mr-3 ${
                          isDark ? "text-white" : "text-gray-900"
                        }`}
                      >
                        {recipe.title}
                      </Text>
                      <TouchableOpacity
                        onPress={(e) => {
                          e.stopPropagation();
                          handleDeleteRecipe(String(recipe.id));
                        }}
                        disabled={isDeletingSaved}
                        className={`w-10 h-10 rounded-full items-center justify-center ${
                          isDark ? "bg-red-500/20" : "bg-red-50"
                        }`}
                        style={{ opacity: isDeletingSaved ? 0.6 : 1 }}
                      >
                        <MaterialCommunityIcons
                          name="delete-outline"
                          size={20}
                          color="#ef4444"
                        />
                      </TouchableOpacity>
                    </View>
                    <Text
                      className={`text-sm ${
                        isDark ? "text-gray-400" : "text-gray-600"
                      }`}
                      numberOfLines={2}
                    >
                      {recipe.description || ""}
                    </Text>
                    {calculateTotalTime(recipe) > 0 && (
                      <View className="flex-row items-center mt-2">
                        <MaterialCommunityIcons
                          name="clock-outline"
                          size={14}
                          color={isDark ? "#9ca3af" : "#6b7280"}
                        />
                        <Text
                          className={`text-xs ml-1 ${
                            isDark ? "text-gray-400" : "text-gray-500"
                          }`}
                        >
                          {calculateTotalTime(recipe)}
                          {t("common.minutes")}
                        </Text>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )
        ) : loading ? null : activeTab === "generated" &&
          generatedRecipes.length === 0 ? (
          <View className="flex-1 items-center justify-center py-20 px-6">
            <View className="w-24 h-24 rounded-full bg-primary/10 items-center justify-center mb-6">
              <MaterialCommunityIcons
                name="chef-hat"
                size={48}
                color="#2bee7c"
              />
            </View>
            <Text
              className={`text-xl font-bold mb-3 text-center ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("recipes.noGeneratedRecipes")}
            </Text>
            <Text
              className={`text-base text-center mb-2 ${
                isDark ? "text-gray-400" : "text-gray-600"
              }`}
            >
              {t("recipes.noGeneratedDesc")}
            </Text>
            {recipeUsage !== null && (
              <View className="mb-4 items-center">
                {/* プレミアム時：広告なしで無制限 */}
                {recipeUsage.remaining === -1 ? (
                  <View className="px-4 py-2 rounded-full bg-primary/20">
                    <Text
                      className={`text-sm font-medium text-center ${
                        isDark ? "text-white" : "text-gray-800"
                      }`}
                    >
                      {t("recipes.premiumUnlimitedNoAd")}
                    </Text>
                  </View>
                ) : (
                  <>
                    {/* 基本回数の残り */}
                    {!(
                      recipeUsage.remaining === 0 &&
                      (recipeUsage.adUnlockRemaining ?? 0) > 0
                    ) && (
                      <View
                        className={`px-4 py-2 rounded-full ${
                          recipeUsage.remaining === 0
                            ? "bg-red-500/15"
                            : "bg-primary/20"
                        }`}
                      >
                        <Text
                          className={`text-sm font-medium text-center ${
                            recipeUsage.remaining === 0
                              ? isDark
                                ? "text-red-300"
                                : "text-red-700"
                              : isDark
                              ? "text-white"
                              : "text-gray-800"
                          }`}
                        >
                          {recipeUsage.remaining === 0
                            ? t("recipes.dailyLimitReached")
                            : t("recipes.remainingToday", {
                                remaining: recipeUsage.remaining,
                                limit: recipeUsage.limit,
                              })}
                        </Text>
                      </View>
                    )}
                    {/* プレミアム誘導（基本回数が0のとき） */}
                    {recipeUsage.remaining === 0 && (
                      <TouchableOpacity
                        onPress={() => router.push("/premium")}
                        className={`mt-4 flex-row items-center justify-center gap-2 py-3 px-5 rounded-full border ${
                          isDark
                            ? "bg-amber-500/20 border-amber-400/40"
                            : "bg-amber-500/15 border-amber-500/30"
                        }`}
                      >
                        <Text
                          className={`text-lg font-bold ${
                            isDark ? "text-amber-300" : "text-amber-700"
                          }`}
                        >
                          {t("recipes.premiumUnlimitedNoAdShort")}
                        </Text>
                        <MaterialCommunityIcons
                          name="chevron-right"
                          size={22}
                          color={isDark ? "#fcd34d" : "#b45309"}
                        />
                      </TouchableOpacity>
                    )}
                  </>
                )}
              </View>
            )}
            <TouchableOpacity
              onPress={handleGenerateRecipeClick}
              disabled={ingredientCount === 0}
              className={`px-8 py-4 rounded-full ${
                ingredientCount === 0 ? "bg-gray-400" : "bg-primary"
              }`}
            >
              <Text className="text-gray-900 font-bold text-base">
                {canGenerateByWatchingAd
                  ? t("recipes.generateWithAd")
                  : t("recipes.generateRecipe")}
              </Text>
            </TouchableOpacity>
            {ingredientCount === 0 && (
              <Text
                className={`text-sm mt-4 ${
                  isDark ? "text-gray-400" : "text-gray-600"
                }`}
              >
                {t("recipes.addIngredientsNote")}
              </Text>
            )}
          </View>
        ) : (
          <View className="p-4">
            {recipeUsage !== null && (
              <View className="mb-4">
                {/* プレミアム時：広告なしで無制限 */}
                {recipeUsage.remaining === -1 ? (
                  <View className="px-4 py-2 rounded-full self-start bg-primary/20">
                    <Text
                      className={`text-sm font-medium ${
                        isDark ? "text-white" : "text-gray-800"
                      }`}
                    >
                      {t("recipes.premiumUnlimitedNoAd")}
                    </Text>
                  </View>
                ) : (
                  <>
                    {/* 基本回数の残り */}
                    {!(
                      recipeUsage.remaining === 0 &&
                      (recipeUsage.adUnlockRemaining ?? 0) > 0
                    ) && (
                      <View
                        className={`px-4 py-2 rounded-full self-start ${
                          recipeUsage.remaining === 0
                            ? "bg-red-500/15"
                            : "bg-primary/20"
                        }`}
                      >
                        <Text
                          className={`text-sm font-medium ${
                            recipeUsage.remaining === 0
                              ? isDark
                                ? "text-red-300"
                                : "text-red-700"
                              : isDark
                              ? "text-white"
                              : "text-gray-800"
                          }`}
                        >
                          {recipeUsage.remaining === 0
                            ? t("recipes.dailyLimitReached")
                            : t("recipes.remainingToday", {
                                remaining: recipeUsage.remaining,
                                limit: recipeUsage.limit,
                              })}
                        </Text>
                      </View>
                    )}
                    {/* プレミアム誘導（基本回数が0のとき） */}
                    {recipeUsage.remaining === 0 && (
                      <TouchableOpacity
                        onPress={() => router.push("/premium")}
                        className={`mt-4 flex-row items-center gap-2 py-2.5 px-4 rounded-full self-start border ${
                          isDark
                            ? "bg-amber-500/20 border-amber-400/40"
                            : "bg-amber-500/15 border-amber-500/30"
                        }`}
                      >
                        <Text
                          className={`text-base font-bold ${
                            isDark ? "text-amber-300" : "text-amber-700"
                          }`}
                        >
                          {t("recipes.premiumUnlimitedNoAdShort")}
                        </Text>
                        <MaterialCommunityIcons
                          name="chevron-right"
                          size={20}
                          color={isDark ? "#fcd34d" : "#b45309"}
                        />
                      </TouchableOpacity>
                    )}
                  </>
                )}
              </View>
            )}
            {generatedRecipes.map((recipe, index) => (
              <TouchableOpacity
                key={`${recipe.id}-${index}`}
                onPress={() => handleRecipePress(recipe)}
                className={`mb-4 rounded-xl overflow-hidden border ${
                  isDark
                    ? "bg-white/5 border-white/10"
                    : "bg-white border-gray-200"
                }`}
              >
                {/* レシピ情報 */}
                <View className="p-4">
                  <View className="flex-row items-start justify-between mb-2">
                    <Text
                      className={`text-xl font-bold flex-1 mr-3 ${
                        isDark ? "text-white" : "text-gray-900"
                      }`}
                    >
                      {recipe.title}
                    </Text>
                    <TouchableOpacity
                      onPress={(e) => {
                        e.stopPropagation();
                        handleSaveRecipe(recipe);
                      }}
                      disabled={isRecipeSaved(recipe.title)}
                      className={`w-10 h-10 rounded-full items-center justify-center ${
                        isRecipeSaved(recipe.title)
                          ? "bg-primary/20"
                          : isDark
                          ? "bg-white/10"
                          : "bg-gray-100"
                      }`}
                    >
                      <MaterialCommunityIcons
                        name={
                          isRecipeSaved(recipe.title)
                            ? "bookmark"
                            : "bookmark-outline"
                        }
                        size={20}
                        color={
                          isRecipeSaved(recipe.title)
                            ? "#2bee7c"
                            : isDark
                            ? "#9ca3af"
                            : "#6b7280"
                        }
                      />
                    </TouchableOpacity>
                  </View>
                  {recipe.description && (
                    <Text
                      className={`text-sm mb-3 ${
                        isDark ? "text-gray-400" : "text-gray-600"
                      }`}
                      numberOfLines={2}
                    >
                      {recipe.description}
                    </Text>
                  )}

                  <View className="flex-row items-center gap-4">
                    <View className="flex-row items-center gap-1">
                      <MaterialCommunityIcons
                        name="clock-outline"
                        size={16}
                        color={isDark ? "#9ca3af" : "#6b7280"}
                      />
                      <Text
                        className={`text-xs ${
                          isDark ? "text-gray-400" : "text-gray-600"
                        }`}
                      >
                        {calculateTotalTime(recipe)}
                        {t("common.minutes")}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-1">
                      <MaterialCommunityIcons
                        name="account-group"
                        size={16}
                        color={isDark ? "#9ca3af" : "#6b7280"}
                      />
                      <Text
                        className={`text-xs ${
                          isDark ? "text-gray-400" : "text-gray-600"
                        }`}
                      >
                        {recipe.servings}
                        {t("common.servings")}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-1">
                      <MaterialCommunityIcons
                        name="chef-hat"
                        size={16}
                        color={isDark ? "#9ca3af" : "#6b7280"}
                      />
                      <Text
                        className={`text-xs ${
                          isDark ? "text-gray-400" : "text-gray-600"
                        }`}
                      >
                        {recipe.difficulty}
                      </Text>
                    </View>
                  </View>

                  {recipe.aiGenerated && (
                    <View className="mt-3 px-3 py-1 bg-primary/20 rounded-full self-start">
                      <Text className="text-primary text-xs font-bold">
                        {t("recipes.aiGenerated")}
                      </Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Floating Action Button - 生成タブでレシピがある時のみ表示 */}
      {!loading && activeTab === "generated" && generatedRecipes.length > 0 && (
        <TouchableOpacity
          onPress={handleGenerateRecipeClick}
          className="absolute right-6 w-16 h-16 rounded-full shadow-2xl items-center justify-center bg-primary"
          style={{ bottom: (isBannerVisible ? APP_BANNER_HEIGHT : 0) + 24 }}
        >
          <MaterialCommunityIcons name="refresh" size={28} color="#111814" />
        </TouchableOpacity>
      )}

      {/* トースト通知 */}
      <Toast
        visible={showToast}
        message={toastMessage}
        type={toastType}
        duration={toastType === "success" ? 1800 : 3000}
        onHide={() => setShowToast(false)}
      />

      {/* レシピ保存完了トースト */}
      <Toast
        visible={showSaveToast}
        message={t("recipes.savedToast", { name: savedRecipeName })}
        type="success"
        duration={3000}
        onHide={() => setShowSaveToast(false)}
        actions={[
          {
            label: t("recipes.viewSaved"),
            onPress: () => setActiveTab("saved"),
          },
        ]}
      />

      {/* 削除確認ダイアログ */}
      <ConfirmDialog
        visible={showDeleteDialog}
        title={t("recipes.deleteRecipe")}
        message={t("recipes.deleteRecipeConfirm")}
        confirmText={t("common.delete")}
        confirmColor="danger"
        confirmDisabled={isDeletingSaved}
        onConfirm={confirmDeleteRecipe}
        onCancel={() => {
          setShowDeleteDialog(false);
          setRecipeToDelete(null);
        }}
      />

      {/* レシピ生成設定モーダル */}
      <Modal
        visible={showCategoryModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setShowCategoryModal(false);
          setSelectedCategory(null);
          setSelectedServings(null);
        }}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => {
            setShowCategoryModal(false);
            setSelectedCategory(null);
            setSelectedServings(null);
          }}
          className="flex-1 bg-black/50 justify-center px-4"
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
            className={`rounded-3xl overflow-hidden max-h-[90%] ${
              isDark ? "bg-gray-800" : "bg-white"
            }`}
          >
            <ScrollView showsVerticalScrollIndicator={false}>
              {/* ヘッダー */}
              <View
                className={`px-6 py-5 border-b ${
                  isDark ? "border-white/10" : "border-gray-200"
                }`}
              >
                <Text
                  className={`text-2xl font-bold ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("recipes.categorySettings")}
                </Text>
                <Text
                  className={`text-sm mt-2 ${
                    isDark ? "text-gray-400" : "text-gray-600"
                  }`}
                >
                  {t("recipes.categorySettingsDesc")}
                </Text>
              </View>

              {/* カテゴリー選択 */}
              <View className="p-4">
                <Text
                  className={`text-base font-semibold mb-3 ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("recipes.recipeType")}
                </Text>
                <View className="flex-row flex-wrap gap-3">
                  {recipeCategories.map((category) => (
                    <TouchableOpacity
                      key={category.id}
                      onPress={() => setSelectedCategory(category.id)}
                      className={`flex-1 min-w-[45%] p-4 rounded-2xl border-2 ${
                        selectedCategory === category.id
                          ? isDark
                            ? "bg-primary/20 border-primary"
                            : "bg-primary/10 border-primary"
                          : isDark
                          ? "bg-white/5 border-white/10"
                          : "bg-gray-50 border-gray-200"
                      }`}
                    >
                      <View className="items-center gap-2">
                        <View
                          className={`w-12 h-12 rounded-full items-center justify-center ${
                            selectedCategory === category.id
                              ? "bg-primary/20"
                              : isDark
                              ? "bg-white/10"
                              : "bg-gray-200"
                          }`}
                        >
                          <MaterialCommunityIcons
                            name={category.icon as any}
                            size={24}
                            color={
                              selectedCategory === category.id
                                ? "#2bee7c"
                                : isDark
                                ? "#9ca3af"
                                : "#6b7280"
                            }
                          />
                        </View>
                        <Text
                          className={`text-sm font-medium text-center ${
                            selectedCategory === category.id
                              ? isDark
                                ? "text-primary"
                                : "text-gray-900"
                              : isDark
                              ? "text-gray-300"
                              : "text-gray-700"
                          }`}
                        >
                          {category.label}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* 何人前選択 */}
              <View className="px-4 pb-4">
                <Text
                  className={`text-base font-semibold mb-3 ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("recipes.servingsOptional")}
                </Text>
                <View className="flex-row flex-wrap gap-3">
                  {[1, 2, 3, 4].map((servings) => (
                    <TouchableOpacity
                      key={servings}
                      onPress={() =>
                        setSelectedServings(
                          selectedServings === servings ? null : servings
                        )
                      }
                      className={`flex-1 min-w-[22%] p-3 rounded-xl border-2 ${
                        selectedServings === servings
                          ? isDark
                            ? "bg-primary/20 border-primary"
                            : "bg-primary/10 border-primary"
                          : isDark
                          ? "bg-white/5 border-white/10"
                          : "bg-gray-50 border-gray-200"
                      }`}
                    >
                      <Text
                        className={`text-center font-medium ${
                          selectedServings === servings
                            ? isDark
                              ? "text-primary"
                              : "text-gray-900"
                            : isDark
                            ? "text-gray-300"
                            : "text-gray-700"
                        }`}
                      >
                        {t("recipes.servingsLabel", { count: servings })}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* 注意書き */}
              <View className="px-4 pb-4">
                <View
                  className={`rounded-lg p-3 ${
                    isDark
                      ? "bg-white/5 border border-white/10"
                      : "bg-gray-50 border border-gray-200"
                  }`}
                >
                  <View className="flex-row items-start gap-2">
                    <MaterialCommunityIcons
                      name="information-outline"
                      size={16}
                      color={isDark ? "#9ca3af" : "#6b7280"}
                      style={{ marginTop: 2 }}
                    />
                    <Text
                      className={`text-xs leading-5 flex-1 ${
                        isDark ? "text-gray-400" : "text-gray-600"
                      }`}
                    >
                      {t("recipes.settingsNote")}
                    </Text>
                  </View>
                </View>
              </View>
            </ScrollView>

            {/* フッター */}
            <View
              className={`px-6 py-4 border-t ${
                isDark ? "border-white/10" : "border-gray-200"
              }`}
            >
              <View className="flex-row gap-3">
                <TouchableOpacity
                  onPress={() => {
                    setShowCategoryModal(false);
                    setSelectedCategory(null);
                    setSelectedServings(null);
                  }}
                  className={`flex-1 py-3 rounded-xl ${
                    isDark ? "bg-white/10" : "bg-gray-100"
                  }`}
                >
                  <Text
                    className={`text-center font-medium ${
                      isDark ? "text-gray-300" : "text-gray-700"
                    }`}
                  >
                    {t("common.cancel")}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleGenerateRecipe}
                  disabled={loading}
                  className={`flex-1 py-3 rounded-xl ${
                    loading ? "bg-gray-400" : "bg-primary"
                  }`}
                >
                  <Text className="text-center font-medium text-white">
                    {loading
                      ? t("recipes.generating")
                      : t("recipes.generateRecipe")}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
      <AppBannerAd onVisibilityChange={setIsBannerVisible} />
    </View>
  );
}
