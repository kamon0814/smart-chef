/**
 * Add Item Screen
 * 手動で食材を追加する画面
 */

import { MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFridge } from "../contexts/FridgeContext";
import { useColorScheme } from "../hooks/use-color-scheme";
import { useLocale } from "../hooks/useLocale";
import { t } from "../i18n";
import { FoodCategory } from "../types";
import { AppBannerAd, APP_BANNER_HEIGHT } from "../components/ads/BannerAd";
import { logger } from "../utils/logger";

export default function AddItemScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const insets = useSafeAreaInsets();
  const { addItem } = useFridge();
  useLocale();

  // フォームの状態
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [category, setCategory] = useState<FoodCategory>("その他");
  const [expiryDate, setExpiryDate] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [savedItemName, setSavedItemName] = useState("");
  const [isBannerVisible, setIsBannerVisible] = useState(false);

  const defaultCategories: FoodCategory[] = [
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

  const allCategories = [...defaultCategories, ...customCategories];

  /**
   * カスタムカテゴリーをロード
   */
  useEffect(() => {
    loadCustomCategories();
  }, []);

  const loadCustomCategories = async () => {
    try {
      const saved = await AsyncStorage.getItem("@custom_categories");
      if (saved) {
        setCustomCategories(JSON.parse(saved));
      }
    } catch (error) {
      logger.warn("Failed to load custom categories:", error);
    }
  };

  /**
   * カスタムカテゴリーを追加
   */
  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) {
      Alert.alert(t("common.error"), t("addItem.categoryNameRequired"));
      return;
    }

    if (allCategories.includes(newCategoryName.trim())) {
      Alert.alert(t("common.error"), t("addItem.categoryExists"));
      return;
    }

    try {
      const updated = [...customCategories, newCategoryName.trim()];
      await AsyncStorage.setItem("@custom_categories", JSON.stringify(updated));
      setCustomCategories(updated);
      setCategory(newCategoryName.trim() as FoodCategory);
      setNewCategoryName("");
      setShowAddCategory(false);
    } catch (error) {
      logger.warn("Failed to save custom category:", error);
      Alert.alert(t("common.error"), t("addItem.categorySaveFailed"));
    }
  };

  /**
   * カスタムカテゴリーを削除
   */
  const handleDeleteCategory = async (categoryToDelete: string) => {
    Alert.alert(
      t("addItem.deleteCategoryTitle"),
      t("addItem.deleteCategoryConfirm", { name: categoryToDelete }),
      [
        {
          text: t("common.cancel"),
          style: "cancel",
        },
        {
          text: t("common.delete"),
          style: "destructive",
          onPress: async () => {
            try {
              const updated = customCategories.filter(
                (cat) => cat !== categoryToDelete
              );
              await AsyncStorage.setItem(
                "@custom_categories",
                JSON.stringify(updated)
              );
              setCustomCategories(updated);
              // 削除したカテゴリーが選択されていた場合、「その他」に変更
              if (category === categoryToDelete) {
                setCategory("その他");
              }
            } catch (error) {
              logger.warn("Failed to delete custom category:", error);
              Alert.alert(t("common.error"), t("addItem.categoryDeleteFailed"));
            }
          },
        },
      ]
    );
  };

  /**
   * 冷蔵庫に追加
   */
  const handleAddToFridge = async () => {
    if (!name.trim()) {
      Alert.alert(t("common.error"), t("addItem.nameRequired"));
      return;
    }

    try {
      setSaving(true);

      const expiryStr = expiryDate
        ? `${expiryDate.getFullYear()}-${String(
            expiryDate.getMonth() + 1
          ).padStart(2, "0")}-${String(expiryDate.getDate()).padStart(2, "0")}`
        : null;

      await addItem({
        name: name.trim(),
        category,
        quantity: quantity.trim() || "1個",
        expiry: expiryStr,
        freshness: 100,
        image: "",
        aiRecommended: false,
      });

      // 成功モーダルを表示
      setSavedItemName(name.trim());
      setShowSuccessModal(true);
    } catch (error: any) {
      logger.warn("Add Error:", error);
      // 重複エラーの場合は特別なメッセージを表示
      if (error.message?.includes("既に冷蔵庫に登録されています")) {
        Alert.alert(t("addItem.duplicateTitle"), error.message, [
          {
            text: t("addItem.duplicateViewFridge"),
            onPress: () => router.replace("/(tabs)/fridge"),
          },
          {
            text: t("addItem.duplicateContinue"),
            style: "cancel",
          },
        ]);
      } else {
        Alert.alert(t("common.error"), error.message || t("addItem.addFailed"));
      }
    } finally {
      setSaving(false);
    }
  };

  /**
   * 日付選択時のハンドラー
   */
  const onDateChange = (event: any, date?: Date) => {
    if (Platform.OS === "android") {
      setShowDatePicker(false);
    }
    if (date) {
      setExpiryDate(date);
    }
  };

  return (
    <View
      className={`flex-1 ${
        isDark ? "bg-background-dark" : "bg-background-light"
      }`}
    >
      {/* ヘッダー */}
      <View
        className={`px-4 pb-6 border-b ${
          isDark
            ? "bg-gradient-to-b from-blue-500/10 to-background-dark border-white/10"
            : "bg-gradient-to-b from-blue-50 to-white border-gray-200"
        }`}
        style={{ paddingTop: insets.top + 12 }}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          className="flex-row items-center gap-2 mb-6"
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={24}
            color={isDark ? "#fff" : "#111814"}
          />
          <Text
            className={`text-base font-medium ${
              isDark ? "text-white" : "text-gray-900"
            }`}
          >
            {t("common.back")}
          </Text>
        </TouchableOpacity>

        <View className="flex-row items-center gap-4">
          <View className="w-16 h-16 rounded-2xl bg-blue-500/20 items-center justify-center">
            <MaterialCommunityIcons
              name="pencil-plus"
              size={32}
              color="#3b82f6"
            />
          </View>
          <View className="flex-1">
            <Text
              className={`text-2xl font-bold mb-1 ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("addItem.title")}
            </Text>
            <Text
              className={`text-sm ${
                isDark ? "text-gray-400" : "text-gray-600"
              }`}
            >
              {t("addItem.description")}
            </Text>
          </View>
        </View>
      </View>

      {/* フォーム */}
      <ScrollView
        className="flex-1 px-4 py-6"
        contentContainerStyle={{
          paddingBottom: (isBannerVisible ? APP_BANNER_HEIGHT : 0) + 24,
        }}
      >
        {/* 食材名 */}
        <View className="mb-6">
          <View className="flex-row items-center gap-2 mb-2">
            <MaterialCommunityIcons name="food" size={20} color="#2bee7c" />
            <Text
              className={`text-base font-bold ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("addItem.ingredientName")}{" "}
              <Text className="text-red-500">{t("addItem.required")}</Text>
            </Text>
          </View>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={t("addItem.ingredientNamePlaceholder")}
            placeholderTextColor={isDark ? "#6b7280" : "#9ca3af"}
            style={{
              height: 48,
              lineHeight: 20,
            }}
            className={`px-4 rounded-lg text-base ${
              isDark
                ? "bg-white/10 text-white border border-white/20"
                : "bg-white text-gray-900 border border-gray-300"
            }`}
          />
        </View>

        {/* 数量 */}
        <View className="mb-6">
          <View className="flex-row items-center gap-2 mb-2">
            <MaterialCommunityIcons
              name="package-variant"
              size={20}
              color="#2bee7c"
            />
            <Text
              className={`text-base font-bold ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("addItem.quantity")}
            </Text>
          </View>
          <TextInput
            value={quantity}
            onChangeText={setQuantity}
            placeholder={t("addItem.quantityPlaceholder")}
            placeholderTextColor={isDark ? "#6b7280" : "#9ca3af"}
            style={{
              height: 48,
              lineHeight: 20,
            }}
            className={`px-4 rounded-lg text-base ${
              isDark
                ? "bg-white/10 text-white border border-white/20"
                : "bg-white text-gray-900 border border-gray-300"
            }`}
          />
        </View>

        {/* カテゴリー */}
        <View className="mb-6">
          <View className="flex-row items-center gap-2 mb-2">
            <MaterialCommunityIcons name="shape" size={20} color="#2bee7c" />
            <Text
              className={`text-base font-bold ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("addItem.category")}
            </Text>
          </View>
          <View className="flex-row flex-wrap gap-2">
            {allCategories.map((cat) => {
              const isCustom = customCategories.includes(cat);
              const isSelected = category === cat;
              return (
                <View key={cat} className="relative">
                  <TouchableOpacity
                    onPress={() => setCategory(cat as FoodCategory)}
                    className={`px-4 py-2 rounded-full border ${
                      isSelected
                        ? "bg-primary border-primary"
                        : isDark
                        ? "bg-white/5 border-white/20"
                        : "bg-white border-gray-300"
                    }`}
                  >
                    <Text
                      className={`text-sm font-medium ${
                        isSelected
                          ? "text-gray-900"
                          : isDark
                          ? "text-gray-300"
                          : "text-gray-700"
                      }`}
                    >
                      {t(`categories.${cat}`) || cat}
                    </Text>
                  </TouchableOpacity>
                  {isCustom && isSelected && (
                    <TouchableOpacity
                      onPress={() => handleDeleteCategory(cat)}
                      className="absolute -top-1 -right-1 bg-red-500 rounded-full w-5 h-5 items-center justify-center"
                      style={{ zIndex: 10 }}
                    >
                      <MaterialCommunityIcons
                        name="close"
                        size={14}
                        color="white"
                      />
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}

            {/* カテゴリー追加ボタン */}
            {!showAddCategory ? (
              <TouchableOpacity
                onPress={() => setShowAddCategory(true)}
                className={`px-4 py-2 rounded-full border-2 border-dashed ${
                  isDark
                    ? "bg-white/5 border-white/30"
                    : "bg-white border-gray-400"
                }`}
              >
                <Text
                  className={`text-sm font-medium ${
                    isDark ? "text-gray-300" : "text-gray-700"
                  }`}
                >
                  {t("common.addMore")}
                </Text>
              </TouchableOpacity>
            ) : (
              <View className="w-full flex-row gap-2 mt-2">
                <TextInput
                  value={newCategoryName}
                  onChangeText={setNewCategoryName}
                  placeholder={t("addItem.newCategory")}
                  placeholderTextColor={isDark ? "#6b7280" : "#9ca3af"}
                  style={{ height: 40 }}
                  className={`flex-1 px-4 rounded-lg text-sm ${
                    isDark
                      ? "bg-white/10 text-white border border-white/20"
                      : "bg-white text-gray-900 border border-gray-300"
                  }`}
                  onSubmitEditing={handleAddCategory}
                />
                <TouchableOpacity
                  onPress={handleAddCategory}
                  className="px-6 py-2 rounded-lg bg-blue-500 items-center justify-center"
                  style={{ minWidth: 80 }}
                >
                  <Text className="text-white font-bold text-sm text-center">
                    {t("common.add")}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setShowAddCategory(false);
                    setNewCategoryName("");
                  }}
                  className={`px-6 py-2 rounded-lg items-center justify-center ${
                    isDark ? "bg-white/10" : "bg-gray-200"
                  }`}
                  style={{ minWidth: 80 }}
                >
                  <Text
                    className={`font-bold text-sm text-center ${
                      isDark ? "text-white" : "text-gray-700"
                    }`}
                  >
                    {t("common.cancel")}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>

        {/* 賞味期限 */}
        <View className="mb-6">
          <View className="flex-row items-center gap-2 mb-2">
            <MaterialCommunityIcons
              name="calendar-clock"
              size={20}
              color="#2bee7c"
            />
            <Text
              className={`text-base font-bold ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("addItem.expiryDate")}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => {
              if (!expiryDate) {
                // 未設定の場合は本日を初期値として設定
                const date = new Date();
                date.setHours(0, 0, 0, 0);
                setExpiryDate(date);
              }
              setShowDatePicker(true);
            }}
            className={`px-4 py-3 rounded-lg flex-row items-center justify-between ${
              expiryDate
                ? isDark
                  ? "bg-white/10 border border-white/20"
                  : "bg-white border border-gray-300"
                : "bg-primary border-2 border-primary"
            }`}
          >
            <Text
              className={`text-base ${
                expiryDate
                  ? isDark
                    ? "text-white"
                    : "text-gray-900"
                  : "text-gray-900 font-bold"
              }`}
            >
              {expiryDate
                ? expiryDate.toLocaleDateString(undefined, {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })
                : t("common.selectDate")}
            </Text>
            <MaterialCommunityIcons
              name="calendar"
              size={24}
              color={expiryDate ? "#2bee7c" : "#111814"}
            />
          </TouchableOpacity>
          {expiryDate && (
            <TouchableOpacity
              onPress={() => setExpiryDate(null)}
              className="mt-2 px-3 py-1 self-start rounded-lg bg-gray-500/20"
            >
              <Text className="text-gray-600 text-xs font-medium">
                {t("addItem.clearExpiry")}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* DateTimePicker Modal */}
      {showDatePicker && (
        <Modal
          transparent={true}
          animationType="slide"
          visible={showDatePicker}
          onRequestClose={() => setShowDatePicker(false)}
        >
          <View className="flex-1 justify-end bg-black/50">
            <View
              className={`rounded-t-3xl p-6 ${
                isDark ? "bg-gray-900" : "bg-white"
              }`}
              style={{ paddingBottom: insets.bottom + 24 }}
            >
              <View className="flex-row items-center justify-between mb-4">
                <Text
                  className={`text-lg font-bold ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("addItem.selectExpiryDate")}
                </Text>
                <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                  <MaterialCommunityIcons
                    name="close"
                    size={24}
                    color={isDark ? "#9ca3af" : "#6b7280"}
                  />
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={expiryDate || new Date()}
                mode="date"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={onDateChange}
                minimumDate={(() => {
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  return today;
                })()}
                locale={undefined}
                themeVariant={isDark ? "dark" : "light"}
                textColor={isDark ? "#ffffff" : "#000000"}
                style={{ backgroundColor: "transparent" }}
              />
              {Platform.OS === "ios" && (
                <TouchableOpacity
                  onPress={() => setShowDatePicker(false)}
                  className="mt-6 py-4 rounded-xl items-center bg-primary"
                >
                  <Text className="text-gray-900 font-bold text-base">
                    {t("common.confirm")}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </Modal>
      )}

      {/* ボトムバー */}
      <View
        className={`px-4 py-4 border-t ${
          isDark
            ? "bg-background-dark border-white/10"
            : "bg-white border-gray-200"
        }`}
        style={{ paddingBottom: insets.bottom + 16 }}
      >
        <TouchableOpacity
          onPress={handleAddToFridge}
          disabled={saving || !name.trim()}
          className={`py-4 rounded-lg items-center ${
            saving || !name.trim() ? "bg-gray-400" : "bg-primary"
          }`}
        >
          <Text className="text-gray-900 font-bold text-base">
            {saving ? t("addItem.adding") : t("addItem.addToFridge")}
          </Text>
        </TouchableOpacity>
      </View>

      {/* 追加成功モーダル */}
      <Modal
        visible={showSuccessModal}
        transparent
        animationType="fade"
        onRequestClose={() => {}}
      >
        <View className="flex-1 bg-black/50 justify-center px-4">
          <View
            className={`rounded-3xl overflow-hidden ${
              isDark ? "bg-gray-800" : "bg-white"
            }`}
          >
            {/* ヘッダー */}
            <View className="px-6 py-6 items-center">
              <View className="w-16 h-16 rounded-full bg-primary/20 items-center justify-center mb-4">
                <MaterialCommunityIcons
                  name="check-circle"
                  size={48}
                  color="#2bee7c"
                />
              </View>
              <Text
                className={`text-2xl font-bold mb-2 ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
              >
                {t("addItem.addSuccess")}
              </Text>
              <Text
                className={`text-base text-center ${
                  isDark ? "text-gray-400" : "text-gray-600"
                }`}
              >
                {t("addItem.addSuccessDesc", { name: savedItemName })}
              </Text>
            </View>

            {/* アクションボタン */}
            <View className="px-6 pb-6 gap-3">
              <TouchableOpacity
                onPress={() => {
                  setShowSuccessModal(false);
                  router.replace("/(tabs)/fridge");
                }}
                className="py-4 rounded-xl bg-primary items-center"
              >
                <Text className="text-gray-900 font-bold text-base">
                  {t("addItem.viewFridge")}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setShowSuccessModal(false);
                  setName("");
                  setQuantity("");
                  setCategory("その他");
                  setExpiryDate(null);
                }}
                className={`py-4 rounded-xl items-center border-2 ${
                  isDark
                    ? "bg-white/5 border-white/20"
                    : "bg-gray-50 border-gray-300"
                }`}
              >
                <Text
                  className={`font-bold text-base ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("addItem.continueAdding")}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      <AppBannerAd onVisibilityChange={setIsBannerVisible} />
    </View>
  );
}
