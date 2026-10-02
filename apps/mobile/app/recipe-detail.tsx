/**
 * Recipe Detail Screen
 * レシピ詳細画面
 */

import Toast from "@/components/Toast";
import { useAuth } from "@/contexts/AuthContext";
import { useFridge } from "@/contexts/FridgeContext";
import { useShopping } from "@/contexts/ShoppingContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLocale } from "@/hooks/useLocale";
import { t } from "@/i18n";
import * as savedRecipesApi from "@/services/savedRecipesApi";
import * as storage from "@/services/storage";
import { ApiError } from "@/utils/errors";
import { logger } from "@/utils/logger";
import { Recipe, RecipeDetail, RecipeIngredient } from "@/types";
import { calculateTotalTime } from "@/utils/recipeHelpers";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function RecipeDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    recipeData?: string | string[];
    isSaved?: string | string[];
  }>();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const insets = useSafeAreaInsets();
  const locale = useLocale();
  const { isAuthenticated } = useAuth();
  const { items: fridgeItemsList } = useFridge();
  const fridgeItems = React.useMemo(
    () => fridgeItemsList.map((item) => item.name.toLowerCase()),
    [fridgeItemsList]
  );
  const { items: shoppingItems, addItem } = useShopping();

  const [recipe, setRecipe] = useState<RecipeDetail | null>(null);
  const [savedRecipes, setSavedRecipes] = useState<Recipe[]>([]);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const rawIsSaved = Array.isArray(params.isSaved)
    ? params.isSaved[0]
    : params.isSaved;
  const initialSaved = rawIsSaved === "1" || rawIsSaved === "true";
  // 保存や追加を即時反映し、API が失敗した場合は元の表示へ戻す。
  const [optimisticSaved, setOptimisticSaved] = useState(initialSaved);
  const [pendingAddNames, setPendingAddNames] = useState<
    Record<string, boolean>
  >({});
  const [isAddingAll, setIsAddingAll] = useState(false);
  const [optimisticAdded, setOptimisticAdded] = useState<
    Record<string, boolean>
  >({});

  useEffect(() => {
    loadRecipe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadSavedRecipes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  const loadRecipe = () => {
    try {
      const recipeData = Array.isArray(params.recipeData)
        ? params.recipeData[0]
        : params.recipeData;
      if (typeof recipeData === "string" && recipeData) {
        const parsedRecipe: RecipeDetail = JSON.parse(recipeData);
        setRecipe(parsedRecipe);
      }
    } catch (error) {
      logger.warn("Failed to load recipe:", error);
    }
  };

  // ゲストは端末内、ログイン利用者は API の保存先を参照する。
  const loadSavedRecipes = async () => {
    try {
      const saved = isAuthenticated
        ? await savedRecipesApi.getSavedRecipes()
        : await storage.RecipeStorage.getAll();
      setSavedRecipes(saved);
    } catch (error) {
      logger.warn("Failed to load saved recipes:", error);
    }
  };

  const missingIngredients = useMemo(() => {
    if (!recipe) return [];
    return recipe.ingredients.filter(
      (ingredient) =>
        !fridgeItems.some((fridgeItem) =>
          ingredient.name.toLowerCase().includes(fridgeItem)
        )
    );
  }, [recipe, fridgeItems]);

  // 買い物リストに既に存在する食材名のセット（再訪問でも判定可能）
  const shoppingItemNames = useMemo(
    () => new Set(shoppingItems.map((item) => item.name)),
    [shoppingItems]
  );

  const isInShoppingList = (name: string) =>
    shoppingItemNames.has(name) || !!optimisticAdded[name];

  const showToast = (message: string) => {
    setToastMessage(message);
    setToastVisible(true);
  };

  const isRecipeSaved = useMemo(() => {
    if (!recipe) return false;
    return optimisticSaved || savedRecipes.some((r) => r.title === recipe.title);
  }, [recipe, savedRecipes, optimisticSaved]);

  const handleSaveRecipe = async () => {
    if (!recipe || isRecipeSaved || isSaving) return;
    setIsSaving(true);
    setOptimisticSaved(true);
    try {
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
              (r) => String(r.id) !== String(saved.id) && r.title !== saved.title
            ),
          ];
          return next;
        });
      } else {
        const recipeToSave: Recipe = {
          ...recipe,
          savedAt: new Date().toISOString(),
          aiGenerated: recipe.aiGenerated ?? true,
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
      showToast(t("recipes.savedToast", { name: recipe.title }));
    } catch (error: any) {
      logger.error("Failed to save recipe:", error);
      logger.error("Error details:", {
        message: error instanceof Error ? error.message : String(error),
        name: error instanceof Error ? error.name : typeof error,
        statusCode: error instanceof ApiError ? error.statusCode : undefined,
      });
      setOptimisticSaved(false);
      if (error instanceof ApiError && error.statusCode === 429) {
        showToast(t("recipes.saveLimitReached"));
      } else {
        showToast(t("recipes.saveFailed"));
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddToShopping = async (ingredient: RecipeIngredient) => {
    const key = ingredient.name;
    if (pendingAddNames[key]) return;
    setOptimisticAdded((prev) => ({ ...prev, [key]: true }));
    setPendingAddNames((prev) => ({ ...prev, [key]: true }));
    try {
      await addItem({
        name: ingredient.name,
        quantity: ingredient.amount || t("recipeDetail.appropriate"),
        category: "その他",
        checked: false,
      });
      showToast(t("recipeDetail.addedToShopping", { name: ingredient.name }));
    } catch (error) {
      logger.warn("Failed to add to shopping:", error);
      setOptimisticAdded((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    } finally {
      setPendingAddNames((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleAddAllMissing = async () => {
    const toAdd = missingIngredients.filter((i) => !isInShoppingList(i.name));
    if (toAdd.length === 0) return;
    if (isAddingAll) return;
    setIsAddingAll(true);
    setOptimisticAdded((prev) => {
      const next = { ...prev };
      for (const ingredient of toAdd) next[ingredient.name] = true;
      return next;
    });
    try {
      for (const ingredient of toAdd) {
        await addItem({
          name: ingredient.name,
          quantity: ingredient.amount || t("recipeDetail.appropriate"),
          category: "その他",
          checked: false,
        });
      }
      showToast(
        t("recipeDetail.addedCountToShopping", { count: toAdd.length })
      );
    } catch (error) {
      logger.warn("Failed to add all missing:", error);
      setOptimisticAdded((prev) => {
        const next = { ...prev };
        for (const ingredient of toAdd) delete next[ingredient.name];
        return next;
      });
    } finally {
      setIsAddingAll(false);
    }
  };

  const difficultyLabel = useMemo(() => {
    void locale;
    const difficulty = recipe?.difficulty;
    if (!difficulty) return t("recipeDetail.difficultyDefault");
    const map: Record<string, string> = {
      簡単: t("recipeDetail.difficultyEasy"),
      普通: t("recipeDetail.difficultyNormal"),
      難しい: t("recipeDetail.difficultyHard"),
    };
    return map[difficulty] ?? difficulty;
  }, [recipe, locale]);

  const displayRecipe = useMemo(() => {
    if (!recipe) return null;
    if (locale !== "en") return recipe;
    const r = recipe as RecipeDetail & {
      title_en?: string;
      description_en?: string;
      tips_en?: string[];
      ingredients_en?: RecipeIngredient[];
      steps_en?: RecipeDetail["steps"][number][];
    };
    const displayIngredients = r.ingredients.map((ingredient) => {
      const anyIngredient = ingredient as RecipeIngredient & {
        name_en?: string;
        amount_en?: string;
      };
      return {
        ...ingredient,
        displayName: anyIngredient.name_en ?? ingredient.name,
        displayAmount: anyIngredient.amount_en ?? ingredient.amount,
      };
    });
    const displaySteps = r.steps.map((step) => {
      const anyStep = step as typeof step & {
        description_en?: string;
        tip_en?: string;
      };
      return {
        ...step,
        displayDescription: anyStep.description_en ?? step.description,
        displayTip: anyStep.tip_en ?? step.tip,
      };
    });
    return {
      ...recipe,
      title: r.title_en ?? recipe.title,
      description: r.description_en ?? recipe.description,
      tips: r.tips_en ?? recipe.tips,
      ingredients: displayIngredients as RecipeIngredient[],
      steps: displaySteps as RecipeDetail["steps"],
    } as RecipeDetail;
  }, [recipe, locale]);

  if (!displayRecipe) {
    return (
      <View className="flex-1 items-center justify-center">
        <Text className="text-red-500">{t("recipeDetail.notFound")}</Text>
      </View>
    );
  }

  const inStockCount = displayRecipe.ingredients.filter((ingredient) =>
    fridgeItems.some((fridgeItem) =>
      ingredient.name.toLowerCase().includes(fridgeItem)
    )
  ).length;
  const totalCount = displayRecipe.ingredients.length;

  // 作り方の各ステップの時間を合計（四捨五入）
  const displayTime = calculateTotalTime(displayRecipe);

  return (
    <View
      className={`flex-1 ${
        isDark ? "bg-background-dark" : "bg-background-light"
      }`}
    >
      {/* Top Navigation Bar */}
      <View
        className={`flex-row items-center justify-between p-4 border-b ${
          isDark
            ? "bg-background-dark/90 border-white/10"
            : "bg-white/90 border-gray-100"
        }`}
        style={{ paddingTop: insets.top + 12 }}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          className="w-12 h-12 items-center justify-center"
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={24}
            color={isDark ? "white" : "#111814"}
          />
        </TouchableOpacity>
        <Text
          className={`text-lg font-bold flex-1 text-center ${
            isDark ? "text-white" : "text-gray-900"
          }`}
        >
          {t("recipeDetail.title")}
        </Text>
        <TouchableOpacity
          onPress={handleSaveRecipe}
          disabled={isRecipeSaved || isSaving}
          className={`w-12 h-12 items-center justify-center rounded-full ${
            isRecipeSaved
              ? isDark
                ? "bg-white/5"
                : "bg-gray-100"
              : "bg-primary/10"
          }`}
        >
          <MaterialCommunityIcons
            name={isRecipeSaved ? "bookmark-check" : "bookmark-plus-outline"}
            size={22}
            color={
              isRecipeSaved
                ? isDark
                  ? "#6b7280"
                  : "#9ca3af"
                : "#2bee7c"
            }
          />
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1">
        {/* Recipe Title & Meta */}
        <View className="px-4 pt-6">
          <Text
            className={`text-3xl font-bold mb-1 ${
              isDark ? "text-white" : "text-gray-900"
            }`}
          >
            {displayRecipe.title}
          </Text>
          {displayRecipe.description && (
            <Text
              className={`text-base leading-relaxed mt-2 ${
                isDark ? "text-gray-300" : "text-gray-600"
              }`}
            >
              {displayRecipe.description}
            </Text>
          )}
          {displayRecipe.aiGenerated && (
            <View className="mt-2 px-3 py-1 bg-primary/20 rounded-full self-start">
              <Text className="text-primary text-xs font-bold">
                {t("recipeDetail.aiGeneratedRecipe")}
              </Text>
            </View>
          )}
        </View>

        {/* 目安時間・難易度（明示ラベル） */}
        <View className="px-4 py-4 gap-3">
          <View
            className={`flex-row items-center gap-3 rounded-xl px-4 py-3 ${
              isDark ? "bg-white/10" : "bg-gray-100"
            }`}
          >
            <MaterialCommunityIcons
              name="clock-outline"
              size={20}
              color={isDark ? "#2bee7c" : "#16a34a"}
            />
            <View>
              <Text
                className={`text-xs font-medium ${
                  isDark ? "text-gray-400" : "text-gray-500"
                }`}
              >
                {t("recipeDetail.estimatedTime")}
              </Text>
              <Text
                className={`text-base font-bold ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
              >
                {displayTime}
                {t("common.minutes")}
              </Text>
            </View>
          </View>
          <View
            className={`flex-row items-center gap-3 rounded-xl px-4 py-3 ${
              isDark ? "bg-white/10" : "bg-gray-100"
            }`}
          >
            <MaterialCommunityIcons
              name="chef-hat"
              size={20}
              color={isDark ? "#2bee7c" : "#16a34a"}
            />
            <View>
              <Text
                className={`text-xs font-medium ${
                  isDark ? "text-gray-400" : "text-gray-500"
                }`}
              >
                {t("recipeDetail.difficulty")}
              </Text>
              <Text
                className={`text-base font-bold ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
              >
                {difficultyLabel}
              </Text>
            </View>
          </View>
        </View>

        {/* Inventory Status */}
        <View className="mx-4 mb-6 p-3 rounded-lg bg-primary/10 border border-primary/20 flex-row items-center gap-3">
          <MaterialCommunityIcons name="fridge" size={20} color="#2bee7c" />
          <Text
            className={`text-sm font-bold ${
              isDark ? "text-white" : "text-gray-900"
            }`}
          >
            {t("recipeDetail.fridgeStock", {
              inStock: inStockCount,
              total: totalCount,
            })}
          </Text>
        </View>

        {/* Ingredients Section */}
        <View className="pb-6">
          <Text
            className={`text-lg font-bold px-4 pb-4 ${
              isDark ? "text-white" : "text-gray-900"
            }`}
          >
            {t("recipeDetail.ingredients")} ({displayRecipe.servings}
            {t("common.servings")})
          </Text>

          {/* まとめて追加ボタン */}
          {missingIngredients.length > 0 && (
            <View className="px-4 pb-3">
              {(() => {
                const unadded = missingIngredients.filter(
                  (i) => !isInShoppingList(i.name)
                );
                const allAdded = unadded.length === 0;
                return (
                  <TouchableOpacity
                    onPress={handleAddAllMissing}
                    disabled={allAdded || isAddingAll}
                    className={`flex-row items-center justify-center gap-2 py-3 rounded-xl ${
                      allAdded
                        ? isDark
                          ? "bg-white/5"
                          : "bg-gray-100"
                        : "bg-orange-500"
                    }`}
                    style={{ opacity: isAddingAll ? 0.7 : 1 }}
                  >
                    {isAddingAll ? (
                      <ActivityIndicator size="small" color="white" />
                    ) : (
                      <MaterialCommunityIcons
                        name={allAdded ? "check-circle" : "cart-plus"}
                        size={20}
                        color={
                          allAdded ? (isDark ? "#6b7280" : "#9ca3af") : "white"
                        }
                      />
                    )}
                    <Text
                      className={`text-sm font-bold ${
                        allAdded
                          ? isDark
                            ? "text-gray-500"
                            : "text-gray-400"
                          : "text-white"
                      }`}
                    >
                      {allAdded
                        ? t("recipeDetail.allAdded")
                        : t("recipeDetail.addAllMissing", {
                            count: unadded.length,
                          })}
                    </Text>
                  </TouchableOpacity>
                );
              })()}
            </View>
          )}

          <View className="px-4 space-y-1">
            {displayRecipe.ingredients.map((ingredient) => {
              const inStock = fridgeItems.some((fridgeItem) =>
                ingredient.name.toLowerCase().includes(fridgeItem)
              );
              const isAdded = isInShoppingList(ingredient.name);
              const displayName =
                (ingredient as RecipeIngredient & { displayName?: string })
                  .displayName ?? ingredient.name;
              const displayAmount =
                (ingredient as RecipeIngredient & { displayAmount?: string })
                  .displayAmount ?? ingredient.amount;
              return (
                <View
                  key={ingredient.id}
                  className={`flex-row items-center justify-between p-3 rounded-lg mb-2 ${
                    inStock
                      ? "bg-primary/5 border border-primary/10"
                      : isDark
                      ? "bg-white/5 border border-white/10"
                      : "bg-white border border-gray-100"
                  }`}
                >
                  <View className="flex-row items-center gap-3 flex-1">
                    <MaterialCommunityIcons
                      name={
                        inStock
                          ? "check-circle"
                          : "checkbox-blank-circle-outline"
                      }
                      size={20}
                      color={
                        inStock ? "#2bee7c" : isDark ? "#4b5563" : "#d1d5db"
                      }
                    />
                    <Text
                      className={`text-sm font-medium flex-1 ${
                        isDark ? "text-white" : "text-gray-900"
                      }`}
                    >
                      {displayName}
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-2">
                    {displayAmount ? (
                      <Text
                        className={`text-xs ${
                          isDark ? "text-gray-400" : "text-gray-500"
                        }`}
                      >
                        {displayAmount}
                      </Text>
                    ) : null}
                    {inStock ? (
                      <View
                        className={`px-2 py-1 rounded ${
                          isDark ? "bg-background-dark" : "bg-white"
                        }`}
                      >
                        <Text className="text-xs font-bold text-primary">
                          {t("recipeDetail.inStock")}
                        </Text>
                      </View>
                    ) : isAdded ? (
                      <View
                        className={`px-2 py-1 rounded ${
                          isDark ? "bg-white/10" : "bg-gray-100"
                        }`}
                      >
                        <Text
                          className={`text-xs font-bold ${
                            isDark ? "text-gray-400" : "text-gray-500"
                          }`}
                        >
                          {t("recipeDetail.added")}
                        </Text>
                      </View>
                    ) : (
                      <TouchableOpacity
                        onPress={() => handleAddToShopping(ingredient)}
                        disabled={!!pendingAddNames[ingredient.name]}
                        className="w-8 h-8 items-center justify-center rounded-full bg-primary/10"
                        style={{
                          opacity: pendingAddNames[ingredient.name] ? 0.6 : 1,
                        }}
                      >
                        {pendingAddNames[ingredient.name] ? (
                          <ActivityIndicator size="small" color="#2bee7c" />
                        ) : (
                          <MaterialCommunityIcons
                            name="cart-plus"
                            size={18}
                            color="#2bee7c"
                          />
                        )}
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Instructions Section */}
        <View className="pb-8">
          <Text
            className={`text-lg font-bold px-4 pb-4 ${
              isDark ? "text-white" : "text-gray-900"
            }`}
          >
            {t("recipeDetail.instructions")}
          </Text>
          <View className="px-4 space-y-6">
            {displayRecipe.steps.map((step, index) => {
              const displayDescription =
                (step as typeof step & { displayDescription?: string })
                  .displayDescription ?? step.description;
              const displayTip =
                (step as typeof step & { displayTip?: string }).displayTip ??
                step.tip;
              return (
                <View key={step.id} className="flex-row gap-4 mb-4">
                  <View className="flex-none w-8 h-8 rounded-full bg-primary items-center justify-center">
                    <Text className="font-bold text-gray-900 text-sm">
                      {index + 1}
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text
                      className={`text-base leading-relaxed ${
                        isDark ? "text-gray-200" : "text-gray-800"
                      }`}
                    >
                      {displayDescription}
                    </Text>
                    {step.time && (
                      <Text
                        className={`text-xs mt-1 ${
                          isDark ? "text-gray-400" : "text-gray-500"
                        }`}
                      >
                        {t("recipeDetail.stepTime", { time: step.time })}
                      </Text>
                    )}
                    {displayTip && (
                      <View
                        className={`mt-2 p-2 rounded ${
                          isDark ? "bg-primary/10" : "bg-primary/5"
                        }`}
                      >
                        <Text
                          className={`text-xs ${
                            isDark ? "text-gray-300" : "text-gray-600"
                          }`}
                        >
                          💡 {displayTip}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* AI Pro-tip Card */}
        {displayRecipe.tips && displayRecipe.tips.length > 0 && (
          <View
            className={`mx-4 mb-6 p-5 rounded-xl border ${
              isDark
                ? "bg-white/10 border-white/20"
                : "bg-gray-900 border-gray-800"
            }`}
          >
            <View className="flex-row items-center gap-2 mb-3">
              <MaterialCommunityIcons
                name="star-four-points"
                size={20}
                color="#2bee7c"
              />
              <Text className="font-bold tracking-wide text-white">
                {t("recipeDetail.aiProTips")}
              </Text>
            </View>
            {displayRecipe.tips.map((tip, index) => (
              <Text
                key={index}
                className="text-sm leading-relaxed text-gray-300 mb-2"
              >
                • {tip}
              </Text>
            ))}
          </View>
        )}

        {/* AI生成に関する注意書き */}
        {displayRecipe.aiGenerated && (
          <View
            className={`mx-4 mb-6 px-4 py-4 rounded-xl border ${
              isDark
                ? "bg-amber-500/10 border-amber-500/20"
                : "bg-amber-50 border-amber-200"
            }`}
          >
            <View className="flex-row items-start gap-3">
              <MaterialCommunityIcons
                name="alert-circle"
                size={22}
                color="#f59e0b"
                style={{ marginTop: 2 }}
              />
              <View className="flex-1">
                <Text
                  className={`text-sm leading-6 ${
                    isDark ? "text-amber-100" : "text-amber-900"
                  }`}
                >
                  <Text
                    className={`text-sm font-semibold ${
                      isDark ? "text-amber-100" : "text-amber-900"
                    }`}
                  >
                    {t("recipeDetail.aiDisclaimerLabel")}
                  </Text>{" "}
                  {t("recipeDetail.aiDisclaimer")}
                </Text>
              </View>
            </View>
          </View>
        )}

        <View style={{ paddingBottom: insets.bottom + 16 }} />
      </ScrollView>

      <Toast
        visible={toastVisible}
        message={toastMessage}
        type="success"
        onHide={() => setToastVisible(false)}
      />
    </View>
  );
}
