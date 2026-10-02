/**
 * Edit Item Screen
 * 食材を編集する画面
 */

import { MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ConfirmDialog from "../components/ConfirmDialog";
import Toast from "../components/Toast";
import { useFridge } from "../contexts/FridgeContext";
import { useColorScheme } from "../hooks/use-color-scheme";
import { useLocale } from "../hooks/useLocale";
import { t } from "../i18n";
import { FoodCategory } from "../types";

export default function EditItemScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const itemId = params.id as string;
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const insets = useSafeAreaInsets();
  const {
    items: fridgeItems,
    updateItem: updateFridgeItem,
    loading: fridgeLoading,
  } = useFridge();
  useLocale();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // フォームの状態
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [category, setCategory] = useState<FoodCategory>("その他");
  const [expiryDate, setExpiryDate] = useState<Date | null>(null);
  const [pendingExpiryDate, setPendingExpiryDate] = useState<Date | null>(null); // カレンダー選択中のみ。決定で expiryDate に反映
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [customCategories, setCustomCategories] = useState<string[]>([]);

  // Toast & Dialog状態
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<"success" | "error">("success");
  const [showDeleteCategoryDialog, setShowDeleteCategoryDialog] =
    useState(false);
  const [categoryToDelete, setCategoryToDelete] = useState<string | null>(null);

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
   * 初期データをロード（コンテキストのアイテムから取得）
   */
  useEffect(() => {
    loadCustomCategories();
  }, []);

  useEffect(() => {
    if (!itemId) return;
    if (fridgeLoading) {
      setLoading(true);
      return;
    }
    const item = fridgeItems.find(
      (i) => i.id === itemId || String(i.id) === String(itemId)
    );
    if (item) {
      setName(item.name);
      setQuantity(item.quantity);
      setCategory((item.category || "その他") as FoodCategory);
      setExpiryDate(item.expiry ? new Date(item.expiry) : null);
    } else {
      setToastMessage(t("editItem.itemNotFound"));
      setToastType("error");
      setShowToast(true);
      setTimeout(() => router.back(), 2000);
    }
    setLoading(false);
  }, [itemId, fridgeLoading, fridgeItems, router]);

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

  /**
   * カスタムカテゴリーを追加
   */
  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) {
      setToastMessage(t("editItem.categoryNameRequired"));
      setToastType("error");
      setShowToast(true);
      return;
    }

    if (allCategories.includes(newCategoryName.trim())) {
      setToastMessage(t("editItem.categoryExists"));
      setToastType("error");
      setShowToast(true);
      return;
    }

    try {
      const updated = [...customCategories, newCategoryName.trim()];
      await AsyncStorage.setItem("@custom_categories", JSON.stringify(updated));
      setCustomCategories(updated);
      setCategory(newCategoryName.trim() as FoodCategory);
      setNewCategoryName("");
      setShowAddCategory(false);
      setToastMessage(t("editItem.categoryAdded"));
      setToastType("success");
      setShowToast(true);
    } catch (error) {
      console.error("Failed to save custom category:", error);
      setToastMessage(t("editItem.categorySaveFailed"));
      setToastType("error");
      setShowToast(true);
    }
  };

  /**
   * カスタムカテゴリーを削除
   */
  const handleDeleteCategory = async (categoryName: string) => {
    setCategoryToDelete(categoryName);
    setShowDeleteCategoryDialog(true);
  };

  /**
   * カテゴリー削除確認後の処理
   */
  const confirmDeleteCategory = async () => {
    if (!categoryToDelete) return;

    try {
      const updated = customCategories.filter(
        (cat) => cat !== categoryToDelete
      );
      await AsyncStorage.setItem("@custom_categories", JSON.stringify(updated));
      setCustomCategories(updated);
      if (category === categoryToDelete) {
        setCategory("その他");
      }
      setToastMessage(t("editItem.categoryDeleted"));
      setToastType("success");
      setShowToast(true);
    } catch (error) {
      console.error("Failed to delete custom category:", error);
      setToastMessage(t("editItem.categoryDeleteFailed"));
      setToastType("error");
      setShowToast(true);
    } finally {
      setShowDeleteCategoryDialog(false);
      setCategoryToDelete(null);
    }
  };

  /**
   * 更新を保存
   */
  const handleSave = async () => {
    if (!name.trim()) {
      setToastMessage(t("editItem.nameRequired"));
      setToastType("error");
      setShowToast(true);
      return;
    }

    try {
      setSaving(true);

      const expiryStr = expiryDate
        ? `${expiryDate.getFullYear()}-${String(
            expiryDate.getMonth() + 1
          ).padStart(2, "0")}-${String(expiryDate.getDate()).padStart(2, "0")}`
        : null;

      await updateFridgeItem(itemId, {
        name: name.trim(),
        image: "",
        expiry: expiryStr,
        quantity: quantity || "1個",
        freshness: 100,
        category,
      });

      setToastMessage(t("editItem.updateSuccess"));
      setToastType("success");
      setShowToast(true);
      setTimeout(() => router.back(), 1500);
    } catch (error) {
      console.error("Save error:", error);
      setToastMessage(t("editItem.updateFailed"));
      setToastType("error");
      setShowToast(true);
    } finally {
      setSaving(false);
    }
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    if (Platform.OS === "android") {
      setShowDatePicker(false);
      if (event.type === "set" && selectedDate) {
        setExpiryDate(selectedDate);
      }
      return;
    }
    // iOS spinner: onChange はスクロールごとに発火するため、ここでは一時状態だけ更新。決定ボタンで反映
    if (selectedDate) {
      setPendingExpiryDate(selectedDate);
    }
  };

  if (loading) {
    return (
      <View
        className={`flex-1 items-center justify-center ${
          isDark ? "bg-background-dark" : "bg-background-light"
        }`}
      >
        <ActivityIndicator size="large" color="#2bee7c" />
        <Text
          className={`mt-4 text-base ${
            isDark ? "text-gray-400" : "text-gray-600"
          }`}
        >
          {t("common.loading")}
        </Text>
      </View>
    );
  }

  return (
    <View
      className={`flex-1 ${
        isDark ? "bg-background-dark" : "bg-background-light"
      }`}
    >
      {/* Header */}
      <View
        className="bg-gradient-to-r from-primary to-green-400 px-4 pb-4"
        style={{ paddingTop: insets.top + 16 }}
      >
        <View className="flex-row items-center mb-4">
          <TouchableOpacity
            onPress={() => router.back()}
            className="mr-3 w-10 h-10 items-center justify-center rounded-full bg-white/20"
          >
            <MaterialCommunityIcons name="close" size={24} color="#111814" />
          </TouchableOpacity>
          <View className="flex-1 flex-row items-center">
            <View className="w-12 h-12 rounded-full bg-white/30 items-center justify-center mr-3">
              <MaterialCommunityIcons name="pencil" size={24} color="#111814" />
            </View>
            <View>
              <Text className="text-2xl font-bold text-gray-900">
                {t("editItem.title")}
              </Text>
              <Text className="text-sm text-gray-900/70">
                {t("editItem.description")}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <ScrollView className="flex-1 px-4 pt-6">
        {/* 食材名 */}
        <View className="mb-6">
          <View className="flex-row items-center gap-2 mb-2">
            <MaterialCommunityIcons
              name="food-apple"
              size={20}
              color="#2bee7c"
            />
            <Text
              className={`text-base font-bold ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("editItem.ingredientName")}
            </Text>
          </View>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={t("editItem.ingredientNamePlaceholder")}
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
              {t("editItem.quantity")}
            </Text>
          </View>
          <TextInput
            value={quantity}
            onChangeText={setQuantity}
            placeholder={t("editItem.quantityPlaceholder")}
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
              {t("editItem.category")}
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
                  placeholder={t("editItem.newCategory")}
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
        <View className="mb-8">
          <View className="flex-row items-center gap-2 mb-2">
            <MaterialCommunityIcons name="calendar" size={20} color="#2bee7c" />
            <Text
              className={`text-base font-bold ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("editItem.expiryDate")}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => {
              const date = expiryDate ? new Date(expiryDate) : new Date();
              date.setHours(0, 0, 0, 0);
              setPendingExpiryDate(date);
              setShowDatePicker(true);
            }}
            className={`px-4 py-3 rounded-lg border flex-row items-center justify-between ${
              expiryDate
                ? isDark
                  ? "bg-white/10 border-white/20"
                  : "bg-white border-gray-300"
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
                ? expiryDate.toLocaleDateString(undefined)
                : t("common.selectDate")}
            </Text>
            <MaterialCommunityIcons
              name="calendar-edit"
              size={20}
              color={expiryDate ? "#2bee7c" : "#111814"}
            />
          </TouchableOpacity>
          {expiryDate && (
            <TouchableOpacity
              onPress={() => setExpiryDate(null)}
              className="mt-2 px-3 py-1 self-start rounded-lg bg-gray-500/20"
            >
              <Text className="text-gray-600 text-xs font-medium">
                {t("editItem.clearExpiry")}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* 保存ボタン */}
        <TouchableOpacity
          onPress={handleSave}
          disabled={saving}
          className={`mb-8 py-4 rounded-xl items-center ${
            saving ? "bg-gray-400" : "bg-primary"
          }`}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#111814" />
          ) : (
            <Text className="text-gray-900 text-lg font-bold">
              {t("editItem.updateButton")}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* Date Picker Modal */}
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
                  {t("editItem.selectExpiryDate")}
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
                value={pendingExpiryDate ?? expiryDate ?? new Date()}
                mode="date"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={onDateChange}
                locale={undefined}
                minimumDate={(() => {
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  return today;
                })()}
                themeVariant={isDark ? "dark" : "light"}
                textColor={isDark ? "#ffffff" : "#000000"}
                style={{ backgroundColor: "transparent" }}
              />
              {Platform.OS === "ios" && (
                <TouchableOpacity
                  onPress={() => {
                    const date = pendingExpiryDate ?? expiryDate ?? new Date();
                    date.setHours(0, 0, 0, 0);
                    setExpiryDate(date);
                    setShowDatePicker(false);
                  }}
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

      {/* Toast通知 */}
      <Toast
        visible={showToast}
        message={toastMessage}
        type={toastType}
        duration={3000}
        onHide={() => setShowToast(false)}
      />

      {/* カテゴリー削除確認ダイアログ */}
      <ConfirmDialog
        visible={showDeleteCategoryDialog}
        title={t("editItem.deleteCategoryTitle")}
        message={t("editItem.deleteCategoryConfirm", {
          name: categoryToDelete || "",
        })}
        confirmText={t("common.delete")}
        confirmColor="danger"
        onConfirm={confirmDeleteCategory}
        onCancel={() => {
          setShowDeleteCategoryDialog(false);
          setCategoryToDelete(null);
        }}
      />
    </View>
  );
}
