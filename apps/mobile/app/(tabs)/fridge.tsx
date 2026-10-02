/**
 * Fridge Screen
 * 冷蔵庫管理画面（実データ連携 + 高機能版）
 */

import { useLocale } from "@/hooks/useLocale";
import { t } from "@/i18n";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFridge } from "../../contexts/FridgeContext";
import { useColorScheme } from "../../hooks/use-color-scheme";
import { FoodCategory, FridgeItem } from "../../types";
import { getDaysUntilExpiry, getExpiryStatus } from "../../utils/expiryHelpers";

type SortOption = "expiry" | "name" | "category";

// カテゴリーアイコンマッピング
const CATEGORY_ICONS: Record<string, string> = {
  すべて: "apps",
  野菜: "carrot",
  果物: "food-apple",
  肉: "food-steak",
  魚: "fish",
  乳製品: "cup",
  卵: "egg",
  調味料: "shaker",
  "穀物・麺類": "bowl-mix",
  加工食品: "package-variant",
  冷凍食品: "snowflake",
  飲料: "bottle-soda",
  お菓子: "candy",
  その他: "dots-horizontal",
};

const DEFAULT_CATEGORIES: (FoodCategory | "すべて")[] = [
  "すべて",
  "野菜",
  "果物",
  "肉",
  "魚",
  "乳製品",
  "卵",
  "調味料",
  "穀物・麺類",
  "加工食品",
  "冷凍食品",
  "飲料",
  "お菓子",
  "その他",
];

export default function FridgeScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  useLocale();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { items, loading, removeItem, reload } = useFridge();

  const [refreshing, setRefreshing] = useState(false);
  const [hasInitialLoadCompleted, setHasInitialLoadCompleted] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("すべて");
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("expiry");
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [showAddMenu, setShowAddMenu] = useState(false);

  useEffect(() => {
    loadCustomCategories();
  }, []);

  useEffect(() => {
    if (!loading) {
      setHasInitialLoadCompleted(true);
    }
  }, [loading]);

  // 編集画面から戻ってきたときなど、画面がフォーカスされたら冷蔵庫を再読み込み
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload])
  );

  const loadCustomCategories = async () => {
    try {
      const saved = await AsyncStorage.getItem("@custom_categories");
      if (saved) {
        setCustomCategories(JSON.parse(saved));
      }
    } catch (error) {
      console.error("Failed to load custom categories:", error);
    }
  };

  const allCategories = [...DEFAULT_CATEGORIES, ...customCategories];

  const getCategoryLabel = (category: string) => {
    switch (category) {
      case "すべて":
        return t("fridge.all");
      case "野菜":
        return t("fridge.categoryVegetables");
      case "果物":
        return t("fridge.categoryFruits");
      case "肉":
        return t("fridge.categoryMeat");
      case "魚":
        return t("fridge.categoryFish");
      case "乳製品":
        return t("fridge.categoryDairy");
      case "卵":
        return t("fridge.categoryEggs");
      case "調味料":
        return t("fridge.categorySeasonings");
      case "穀物・麺類":
        return t("fridge.categoryGrains");
      case "加工食品":
        return t("fridge.categoryProcessed");
      case "冷凍食品":
        return t("fridge.categoryFrozen");
      case "飲料":
        return t("fridge.categoryBeverages");
      case "お菓子":
        return t("fridge.categorySnacks");
      case "その他":
        return t("fridge.categoryOther");
      default:
        return category;
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  const handleDeleteItem = async (id: number | string, event?: any) => {
    if (event) {
      event.stopPropagation();
    }

    try {
      await removeItem(id);
    } catch (error) {
      console.error("Delete item error:", error);
      Alert.alert(t("common.error"), t("fridge.deleteFailed"));
      await reload();
    }
  };

  const handleEditItem = (item: FridgeItem) => {
    router.push({
      pathname: "/edit-item",
      params: { id: String(item.id) },
    });
  };

  /**
   * 期限のステータスを計算（「あとN日」ラベルを確実に表示）
   * バッジはインラインスタイルで表示（動的Tailwindが効かない場合に備える）
   */
  const getItemExpiryInfo = (
    expiryDate: string | null
  ): {
    status: "expired" | "urgent" | "ok" | "unset";
    label: string;
    days: number | null;
    badgeBg: string;
  } => {
    if (!expiryDate) {
      return {
        status: "unset",
        label: t("common.unset"),
        days: null,
        badgeBg: "#6b7280",
      };
    }

    const status = getExpiryStatus(expiryDate);
    let days = getDaysUntilExpiry(expiryDate);
    if (typeof days !== "number" || Number.isNaN(days)) {
      days = 0;
    }

    // 日数から必ずラベルを生成（「あとN日」「今日まで」「明日まで」など）
    let label: string;
    if (days < 0) {
      label = t("fridge.daysExpired", { days: Math.abs(days) });
    } else if (days === 0) {
      label = t("fridge.todayExpiry");
    } else if (days === 1) {
      label = t("fridge.tomorrowExpiry");
    } else {
      label = t("fridge.daysLeft", { days });
    }

    const statusMap = {
      expired: "expired",
      expiring_soon: "urgent",
      fresh: "ok",
    } as const;

    const badgeColors: Record<string, string> = {
      expired: "#ef4444",
      urgent: "#f97316",
      ok: "#22c55e",
      unset: "#6b7280",
    };

    return {
      status: statusMap[status],
      label,
      days,
      badgeBg: badgeColors[statusMap[status]] ?? "#6b7280",
    };
  };

  /**
   * フィルタリング＆ソート
   */
  const getFilteredAndSortedItems = () => {
    let filtered = items;

    // カテゴリーフィルター
    if (selectedCategory !== "すべて") {
      filtered = filtered.filter((item) => item.category === selectedCategory);
    }

    // 検索フィルター
    if (searchQuery.trim()) {
      filtered = filtered.filter((item) =>
        item.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // ソート
    const sorted = [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "expiry":
          // 賞味期限未設定は最後に配置
          if (!a.expiry && !b.expiry) return 0;
          if (!a.expiry) return 1;
          if (!b.expiry) return -1;
          return new Date(a.expiry).getTime() - new Date(b.expiry).getTime();
        case "name":
          return a.name.localeCompare(b.name, "ja");
        case "category":
          return (a.category || "").localeCompare(b.category || "", "ja");
        default:
          return 0;
      }
    });

    return sorted;
  };

  /**
   * カテゴリーごとのアイテム数を計算
   */
  const getCategoryCount = (category: string) => {
    if (category === "すべて") return items.length;
    return items.filter((item) => item.category === category).length;
  };

  const filteredItems = getFilteredAndSortedItems();

  // グループ分け（期限切れ、緊急、通常、未設定）
  const expiredItems = filteredItems.filter(
    (item) => getItemExpiryInfo(item.expiry).status === "expired"
  );
  const urgentItems = filteredItems.filter(
    (item) => getItemExpiryInfo(item.expiry).status === "urgent"
  );
  const okItems = filteredItems.filter(
    (item) => getItemExpiryInfo(item.expiry).status === "ok"
  );
  const unsetItems = filteredItems.filter(
    (item) => getItemExpiryInfo(item.expiry).status === "unset"
  );

  return (
    <View
      className={`flex-1 ${
        isDark ? "bg-background-dark" : "bg-background-light"
      }`}
    >
      {/* Header */}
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
              {t("fridge.title")}
            </Text>
            <View className="w-10" />
          </View>
        </View>

        {/* 検索バー */}
        <View className="px-4 pb-3">
          <View
            className={`flex-row items-center px-4 py-2 rounded-lg ${
              isDark ? "bg-white/10" : "bg-gray-100"
            }`}
          >
            <MaterialCommunityIcons
              name="magnify"
              size={20}
              color={isDark ? "#9ca3af" : "#6b7280"}
            />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={t("fridge.searchPlaceholder")}
              placeholderTextColor={isDark ? "#6b7280" : "#9ca3af"}
              className={`flex-1 ml-2 text-base ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery("")}>
                <MaterialCommunityIcons
                  name="close-circle"
                  size={20}
                  color={isDark ? "#9ca3af" : "#6b7280"}
                />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* ソート＆フィルターバー */}
        <View className="flex-row items-center justify-between px-4 pb-3">
          <Text
            className={`text-sm font-medium ${
              isDark ? "text-gray-400" : "text-gray-600"
            }`}
          >
            {t("fridge.itemCount", { count: filteredItems.length })}
          </Text>
          <TouchableOpacity
            onPress={() => setShowSortMenu(!showSortMenu)}
            className={`flex-row items-center gap-1 px-3 py-1.5 rounded-full ${
              isDark ? "bg-white/10" : "bg-gray-100"
            }`}
          >
            <MaterialCommunityIcons
              name="sort"
              size={16}
              color={isDark ? "#9ca3af" : "#6b7280"}
            />
            <Text
              className={`text-xs font-medium ${
                isDark ? "text-gray-300" : "text-gray-700"
              }`}
            >
              {sortBy === "expiry"
                ? t("fridge.sortByExpiry")
                : sortBy === "name"
                ? t("fridge.sortByName")
                : t("fridge.sortByCategory")}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ソートメニュー */}
        {showSortMenu && (
          <View className="px-4 pb-3">
            <View
              className={`rounded-lg overflow-hidden ${
                isDark ? "bg-white/10" : "bg-gray-100"
              }`}
            >
              {[
                {
                  value: "expiry" as SortOption,
                  label: t("fridge.sortByExpiry"),
                },
                { value: "name" as SortOption, label: t("fridge.sortByName") },
                {
                  value: "category" as SortOption,
                  label: t("fridge.sortByCategory"),
                },
              ].map((option, index) => (
                <TouchableOpacity
                  key={option.value}
                  onPress={() => {
                    setSortBy(option.value);
                    setShowSortMenu(false);
                  }}
                  className={`flex-row items-center justify-between px-4 py-3 ${
                    index > 0
                      ? isDark
                        ? "border-t border-white/10"
                        : "border-t border-gray-200"
                      : ""
                  }`}
                >
                  <Text
                    className={`text-sm font-medium ${
                      sortBy === option.value
                        ? "text-primary"
                        : isDark
                        ? "text-gray-300"
                        : "text-gray-700"
                    }`}
                  >
                    {option.label}
                  </Text>
                  {sortBy === option.value && (
                    <MaterialCommunityIcons
                      name="check"
                      size={18}
                      color="#2bee7c"
                    />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Category Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="px-4 pb-3"
        >
          {allCategories.map((category) => {
            const count = getCategoryCount(category);
            const iconName = CATEGORY_ICONS[category] || "dots-horizontal";
            return (
              <TouchableOpacity
                key={category}
                onPress={() => setSelectedCategory(category)}
                className={`mr-2 px-4 py-2 rounded-full flex-row items-center gap-1.5 ${
                  selectedCategory === category
                    ? "bg-primary"
                    : isDark
                    ? "bg-white/10"
                    : "bg-gray-200"
                }`}
              >
                <MaterialCommunityIcons
                  name={iconName as any}
                  size={16}
                  color={
                    selectedCategory === category
                      ? "#111814"
                      : isDark
                      ? "#d1d5db"
                      : "#4b5563"
                  }
                />
                <Text
                  className={`font-medium text-sm ${
                    selectedCategory === category
                      ? "text-gray-900"
                      : isDark
                      ? "text-gray-300"
                      : "text-gray-600"
                  }`}
                >
                  {getCategoryLabel(category)}
                </Text>
                {count > 0 && (
                  <View
                    className={`ml-1 px-1.5 py-0.5 rounded-full ${
                      selectedCategory === category
                        ? "bg-gray-900/20"
                        : isDark
                        ? "bg-white/20"
                        : "bg-gray-400/30"
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        selectedCategory === category
                          ? "text-gray-900"
                          : isDark
                          ? "text-gray-300"
                          : "text-gray-700"
                      }`}
                    >
                      {count}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Content */}
      <ScrollView
        className="flex-1"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={{
          paddingBottom: 32,
        }}
      >
        {loading && items.length === 0 && !hasInitialLoadCompleted ? (
          <View className="flex-1 items-center justify-center py-20">
            <ActivityIndicator size="large" color="#2bee7c" />
          </View>
        ) : filteredItems.length === 0 ? (
          // 空状態
          <View className="flex-1 items-center justify-center py-20 px-6">
            <View className="w-24 h-24 rounded-full bg-primary/10 items-center justify-center mb-6">
              <MaterialCommunityIcons
                name="fridge-outline"
                size={48}
                color="#2bee7c"
              />
            </View>
            <Text
              className={`text-xl font-bold mb-2 ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {searchQuery
                ? t("fridge.notFound")
                : selectedCategory !== "すべて"
                ? t("fridge.emptyCategory", {
                    category: getCategoryLabel(selectedCategory),
                  })
                : t("fridge.emptyFridge")}
            </Text>
            <Text
              className={`text-sm text-center mb-6 ${
                isDark ? "text-gray-400" : "text-gray-600"
              }`}
            >
              {searchQuery
                ? t("fridge.notFoundDesc")
                : t("fridge.emptyFridgeDesc")}
            </Text>
            {!searchQuery && (
              <View className="flex-row gap-3">
                <TouchableOpacity
                  onPress={() => router.push("/(tabs)" as any)}
                  className="px-6 py-3 rounded-lg bg-primary"
                >
                  <View className="flex-row items-center gap-2">
                    <MaterialCommunityIcons
                      name="camera"
                      size={20}
                      color="#111814"
                    />
                    <Text className="font-bold text-gray-900">
                      {t("fridge.scanButton")}
                    </Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => router.push("/add-item")}
                  className={`px-6 py-3 rounded-lg border ${
                    isDark
                      ? "bg-white/10 border-white/20"
                      : "bg-white border-gray-300"
                  }`}
                >
                  <View className="flex-row items-center gap-2">
                    <MaterialCommunityIcons
                      name="pencil-plus"
                      size={20}
                      color={isDark ? "#fff" : "#111814"}
                    />
                    <Text
                      className={`font-bold ${
                        isDark ? "text-white" : "text-gray-900"
                      }`}
                    >
                      {t("fridge.manualAdd")}
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ) : (
          <>
            {/* 期限切れセクション */}
            {expiredItems.length > 0 && (
              <View className="mb-4">
                <View className="flex-row items-center gap-2 px-4 py-3 bg-red-500/10">
                  <MaterialCommunityIcons
                    name="alert-circle"
                    size={20}
                    color="#ef4444"
                  />
                  <Text className="text-red-600 font-bold text-sm">
                    {t("fridge.expired")} ({expiredItems.length})
                  </Text>
                </View>
                <View className="px-4 pt-2">
                  {expiredItems.map((item) => {
                    const expiryInfo = getItemExpiryInfo(item.expiry);
                    return (
                      <TouchableOpacity
                        key={item.id}
                        onPress={() => handleEditItem(item)}
                        activeOpacity={0.7}
                      >
                        <View
                          className={`mb-3 p-4 rounded-xl border ${
                            isDark
                              ? "bg-white/5 border-red-500/30"
                              : "bg-white border-red-500/20"
                          }`}
                        >
                          <View className="flex-row items-start justify-between">
                            <View className="flex-1 mr-3">
                              <View className="flex-row items-center gap-2 mb-1">
                                <Text
                                  className={`text-base font-bold ${
                                    isDark ? "text-white" : "text-gray-900"
                                  }`}
                                >
                                  {item.name}
                                </Text>
                                <View
                                  style={{
                                    backgroundColor: expiryInfo.badgeBg,
                                    paddingHorizontal: 8,
                                    paddingVertical: 2,
                                    borderRadius: 9999,
                                  }}
                                >
                                  <Text
                                    style={{
                                      color: "#ffffff",
                                      fontSize: 12,
                                      fontWeight: "700",
                                    }}
                                  >
                                    {expiryInfo.label}
                                  </Text>
                                </View>
                              </View>
                              <Text
                                className={`text-sm mt-1 ${
                                  isDark ? "text-gray-400" : "text-gray-600"
                                }`}
                              >
                                {t("fridge.expiry")}{" "}
                                {item.expiry
                                  ? new Date(item.expiry).toLocaleDateString(
                                      "ja-JP"
                                    )
                                  : t("fridge.expiryUnset")}
                              </Text>
                              <Text
                                className={`text-sm ${
                                  isDark ? "text-gray-400" : "text-gray-600"
                                }`}
                              >
                                {t("fridge.quantity")} {item.quantity} |{" "}
                                {getCategoryLabel(item.category ?? "")}
                              </Text>
                            </View>
                            <TouchableOpacity
                              onPress={(e) => handleDeleteItem(item.id, e)}
                              className={`w-10 h-10 items-center justify-center rounded-lg ${
                                isDark ? "bg-white/10" : "bg-gray-100"
                              }`}
                            >
                              <MaterialCommunityIcons
                                name="delete-outline"
                                size={20}
                                color="#ef4444"
                              />
                            </TouchableOpacity>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* 緊急セクション */}
            {urgentItems.length > 0 && (
              <View className="mb-4">
                <View className="flex-row items-center gap-2 px-4 py-3 bg-orange-500/10">
                  <MaterialCommunityIcons
                    name="clock-alert"
                    size={20}
                    color="#f97316"
                  />
                  <Text className="text-orange-600 font-bold text-sm">
                    {t("fridge.expiringSoon")} ({urgentItems.length})
                  </Text>
                </View>
                <View className="px-4 pt-2">
                  {urgentItems.map((item) => {
                    const expiryInfo = getItemExpiryInfo(item.expiry);
                    return (
                      <TouchableOpacity
                        key={item.id}
                        onPress={() => handleEditItem(item)}
                        activeOpacity={0.7}
                      >
                        <View
                          className={`mb-3 p-4 rounded-xl border ${
                            isDark
                              ? "bg-white/5 border-orange-500/30"
                              : "bg-white border-orange-500/20"
                          }`}
                        >
                          <View className="flex-row items-start justify-between">
                            <View className="flex-1 mr-3">
                              <View className="flex-row items-center gap-2 mb-1">
                                <Text
                                  className={`text-base font-bold ${
                                    isDark ? "text-white" : "text-gray-900"
                                  }`}
                                >
                                  {item.name}
                                </Text>
                                <View
                                  style={{
                                    backgroundColor: expiryInfo.badgeBg,
                                    paddingHorizontal: 8,
                                    paddingVertical: 2,
                                    borderRadius: 9999,
                                  }}
                                >
                                  <Text
                                    style={{
                                      color: "#ffffff",
                                      fontSize: 12,
                                      fontWeight: "700",
                                    }}
                                  >
                                    {expiryInfo.label}
                                  </Text>
                                </View>
                              </View>
                              <Text
                                className={`text-sm mt-1 ${
                                  isDark ? "text-gray-400" : "text-gray-600"
                                }`}
                              >
                                {t("fridge.expiry")}{" "}
                                {item.expiry
                                  ? new Date(item.expiry).toLocaleDateString(
                                      "ja-JP"
                                    )
                                  : t("fridge.expiryUnset")}
                              </Text>
                              <Text
                                className={`text-sm ${
                                  isDark ? "text-gray-400" : "text-gray-600"
                                }`}
                              >
                                {t("fridge.quantity")} {item.quantity} |{" "}
                                {getCategoryLabel(item.category ?? "")}
                              </Text>
                            </View>
                            <TouchableOpacity
                              onPress={(e) => handleDeleteItem(item.id, e)}
                              className={`w-10 h-10 items-center justify-center rounded-lg ${
                                isDark ? "bg-white/10" : "bg-gray-100"
                              }`}
                            >
                              <MaterialCommunityIcons
                                name="delete-outline"
                                size={20}
                                color={isDark ? "#9ca3af" : "#6b7280"}
                              />
                            </TouchableOpacity>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* 通常セクション */}
            {okItems.length > 0 && (
              <View className="mb-4">
                <View className="flex-row items-center gap-2 px-4 py-3 bg-green-500/10">
                  <MaterialCommunityIcons
                    name="check-circle"
                    size={20}
                    color="#22c55e"
                  />
                  <Text className="text-green-600 font-bold text-sm">
                    {t("fridge.fresh")} ({okItems.length})
                  </Text>
                </View>
                <View className="px-4 pt-2">
                  {okItems.map((item) => {
                    const expiryInfo = getItemExpiryInfo(item.expiry);
                    return (
                      <TouchableOpacity
                        key={item.id}
                        onPress={() => handleEditItem(item)}
                        activeOpacity={0.7}
                      >
                        <View
                          className={`mb-3 p-4 rounded-xl border ${
                            isDark
                              ? "bg-white/5 border-green-500/30"
                              : "bg-white border-green-500/20"
                          }`}
                        >
                          <View className="flex-row items-start justify-between">
                            <View className="flex-1 mr-3">
                              <View className="flex-row items-center gap-2 mb-1">
                                <Text
                                  className={`text-base font-bold ${
                                    isDark ? "text-white" : "text-gray-900"
                                  }`}
                                >
                                  {item.name}
                                </Text>
                                <View
                                  style={{
                                    backgroundColor: expiryInfo.badgeBg,
                                    paddingHorizontal: 8,
                                    paddingVertical: 2,
                                    borderRadius: 9999,
                                  }}
                                >
                                  <Text
                                    style={{
                                      color: "#ffffff",
                                      fontSize: 12,
                                      fontWeight: "700",
                                    }}
                                  >
                                    {expiryInfo.label}
                                  </Text>
                                </View>
                              </View>
                              <Text
                                className={`text-sm mt-1 ${
                                  isDark ? "text-gray-400" : "text-gray-600"
                                }`}
                              >
                                {t("fridge.expiry")}{" "}
                                {item.expiry
                                  ? new Date(item.expiry).toLocaleDateString(
                                      "ja-JP"
                                    )
                                  : t("fridge.expiryUnset")}
                              </Text>
                              <Text
                                className={`text-sm ${
                                  isDark ? "text-gray-400" : "text-gray-600"
                                }`}
                              >
                                {t("fridge.quantity")} {item.quantity} |{" "}
                                {getCategoryLabel(item.category ?? "")}
                              </Text>
                            </View>
                            <TouchableOpacity
                              onPress={(e) => handleDeleteItem(item.id, e)}
                              className={`w-10 h-10 items-center justify-center rounded-lg ${
                                isDark ? "bg-white/10" : "bg-gray-100"
                              }`}
                            >
                              <MaterialCommunityIcons
                                name="delete-outline"
                                size={20}
                                color={isDark ? "#9ca3af" : "#6b7280"}
                              />
                            </TouchableOpacity>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* 賞味期限未設定セクション */}
            {unsetItems.length > 0 && (
              <View className="mb-4">
                <View className="flex-row items-center gap-2 px-4 py-3 bg-gray-500/10">
                  <MaterialCommunityIcons
                    name="calendar-question"
                    size={20}
                    color="#6b7280"
                  />
                  <Text className="text-gray-600 font-bold text-sm">
                    {t("fridge.expiryUnset")} ({unsetItems.length})
                  </Text>
                </View>
                <View className="px-4 pt-2">
                  {unsetItems.map((item) => {
                    const expiryInfo = getItemExpiryInfo(item.expiry);
                    return (
                      <TouchableOpacity
                        key={item.id}
                        onPress={() => handleEditItem(item)}
                        activeOpacity={0.7}
                      >
                        <View
                          className={`mb-3 p-4 rounded-xl border ${
                            isDark
                              ? "bg-white/5 border-white/10"
                              : "bg-white border-gray-200"
                          }`}
                        >
                          <View className="flex-row items-start justify-between">
                            <View className="flex-1 mr-3">
                              <View className="flex-row items-center gap-2 mb-1">
                                <Text
                                  className={`text-base font-bold ${
                                    isDark ? "text-white" : "text-gray-900"
                                  }`}
                                >
                                  {item.name}
                                </Text>
                                <View
                                  style={{
                                    backgroundColor: expiryInfo.badgeBg,
                                    paddingHorizontal: 8,
                                    paddingVertical: 2,
                                    borderRadius: 9999,
                                  }}
                                >
                                  <Text
                                    style={{
                                      color: "#ffffff",
                                      fontSize: 12,
                                      fontWeight: "700",
                                    }}
                                  >
                                    {expiryInfo.label}
                                  </Text>
                                </View>
                              </View>
                              <Text
                                className={`text-sm mt-1 ${
                                  isDark ? "text-gray-400" : "text-gray-600"
                                }`}
                              >
                                {t("fridge.expiryLabel")} {t("common.unset")}
                              </Text>
                              <Text
                                className={`text-sm ${
                                  isDark ? "text-gray-400" : "text-gray-600"
                                }`}
                              >
                                {t("fridge.quantity")} {item.quantity} |{" "}
                                {getCategoryLabel(item.category ?? "")}
                              </Text>
                            </View>
                            <TouchableOpacity
                              onPress={(e) => handleDeleteItem(item.id, e)}
                              className={`w-10 h-10 items-center justify-center rounded-lg ${
                                isDark ? "bg-white/10" : "bg-gray-100"
                              }`}
                            >
                              <MaterialCommunityIcons
                                name="delete-outline"
                                size={20}
                                color={isDark ? "#9ca3af" : "#6b7280"}
                              />
                            </TouchableOpacity>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity
        onPress={() => setShowAddMenu(true)}
        className="absolute bottom-6 right-6 w-16 h-16 bg-primary rounded-full items-center justify-center shadow-lg active:scale-95"
        style={{
          shadowColor: "#2bee7c",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.3,
          shadowRadius: 8,
          elevation: 8,
          bottom: 24,
        }}
      >
        <MaterialCommunityIcons name="plus" size={32} color="#111814" />
      </TouchableOpacity>

      {/* 追加方法選択モーダル */}
      <Modal
        visible={showAddMenu}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAddMenu(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setShowAddMenu(false)}
          className="flex-1 bg-black/50 justify-end"
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
          >
            <View
              className={`rounded-t-3xl p-6 ${
                isDark ? "bg-gray-800" : "bg-white"
              }`}
              style={{ paddingBottom: insets.bottom + 24 }}
            >
              <View className="flex-row items-center justify-between mb-6">
                <Text
                  className={`text-xl font-bold ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("fridge.addIngredient")}
                </Text>
                <TouchableOpacity
                  onPress={() => setShowAddMenu(false)}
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

              <View className="gap-3">
                {/* 食材スキャン */}
                <TouchableOpacity
                  onPress={() => {
                    setShowAddMenu(false);
	                    // ホームタブ（先頭タブ）へ遷移し、カメラを直接起動
	                    router.push({
	                      pathname: "/(tabs)",
	                      // 同じ値だと Home 側の useEffect が発火しないため、毎回ユニーク値を渡す
	                      params: { openCamera: String(Date.now()) },
	                    } as any);
	                  }}
	                  className="relative rounded-xl p-6 shadow-lg active:scale-95 bg-primary"
	                  style={{
                    shadowColor: "#2bee7c",
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: 0.3,
                    shadowRadius: 8,
                    elevation: 8,
                  }}
                >
                  <View className="flex-row items-center gap-4">
                    <View
                      className="w-16 h-16 rounded-full items-center justify-center bg-white"
                      style={{
                        shadowOffset: { width: 0, height: 2 },
                        shadowRadius: 4,
                        elevation: 4,
                      }}
                    >
                      <MaterialCommunityIcons
                        name="camera"
                        size={32}
                        color="#2bee7c"
                      />
                    </View>
                    <View className="flex-1">
                      <Text className="text-xl font-bold mb-1 text-gray-900">
                        {t("fridge.scanIngredient")}
                      </Text>
                      <Text className="text-sm font-medium text-gray-900/70">
                        {t("fridge.scanIngredientDesc")}
                      </Text>
                    </View>
                    <MaterialCommunityIcons
                      name="chevron-right"
                      size={28}
                      color="#111814"
                    />
                  </View>
                </TouchableOpacity>

                {/* 手動で登録 */}
                <TouchableOpacity
                  onPress={() => {
                    setShowAddMenu(false);
                    router.push("/add-item");
                  }}
                  className={`relative rounded-2xl p-4 border active:scale-95 ${
                    isDark
                      ? "bg-white/10 border-white/20"
                      : "bg-white border-gray-300"
                  }`}
                  style={{
                    shadowColor: "#000",
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.1,
                    shadowRadius: 4,
                    elevation: 3,
                  }}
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
                        {t("fridge.manualAdd")}
                      </Text>
                      <Text
                        className={`text-sm font-medium ${
                          isDark ? "text-gray-400" : "text-gray-600"
                        }`}
                      >
                        {t("fridge.manualAddDesc")}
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
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}
