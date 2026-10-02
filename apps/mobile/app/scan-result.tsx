/**
 * Scan Result Screen
 * スキャン結果画面（食材・レシート両対応）
 */

import { useFridge } from "@/contexts/FridgeContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLocale } from "@/hooks/useLocale";
import { t } from "@/i18n";
import { FoodCategory } from "@/types";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "../components/Toast";

type ScanType = "ingredients" | "receipt";

interface ScanResultPayload {
  items?: {
    name: string;
    quantity?: string;
    category?: string;
    price?: number;
  }[];
  metadata?: {
    store?: string;
    purchaseDate?: string;
  };
}

interface EditableItem {
  id: string;
  name: string;
  quantity: string;
  category: string;
  expiryDays: number;
  expiryDateSet: boolean;
  selected: boolean;
  editing: boolean;
  price?: number;
}

export default function ScanResultScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const locale = useLocale();
  const insets = useSafeAreaInsets();
  const { addItem: addFridgeItem } = useFridge();

  // パラメータから取得
  const scanType: ScanType =
    params.scanType === "receipt" ? "receipt" : "ingredients";
  const rawData = params.rawData as string | undefined;
  const errorMessage =
    (params.errorMessage as string | undefined) ??
    (params.error as string | undefined);

  // データをパース
  const [scanData] = useState<ScanResultPayload | null>(() => {
    if (!rawData) return null;
    try {
      const parsed = JSON.parse(rawData) as ScanResultPayload;
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      return null;
    }
  });

  // 編集可能な状態
  const [items, setItems] = useState<EditableItem[]>(() => {
    // scanData が null または items が無い場合は空配列
    if (!scanData || !scanData.items || scanData.items.length === 0) {
      return [];
    }

    // 食材スキャンのデータを処理
    return scanData.items.map((item: any, index: number) => ({
      id: `item-${index}`,
      name: item.name,
      quantity: item.quantity || "1個",
      category: item.category || "その他",
      expiryDays: 0, // 初期値は0（未設定）
      expiryDateSet: false, // カレンダーで設定されたかどうか
      selected: true,
      editing: false,
    }));
  });

  const [saving, setSaving] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState(new Date());

  // Toast状態
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<"success" | "error">("success");

  const getCategoryLabel = (category: string) => {
    const label = t(`categories.${category}`);
    if (typeof label === "string" && label.toLowerCase().includes("missing")) {
      return category;
    }
    return label;
  };

  // すべて追加完了状態
  const [allItemsAdded, setAllItemsAdded] = useState(false);
  const [addedItemsCount, setAddedItemsCount] = useState(0);

  /**
   * アイテムの選択切り替え
   */
  const toggleItemSelection = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, selected: !item.selected } : item
      )
    );
  };

  /**
   * 編集モードの切り替え
   */
  const toggleItemEditing = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, editing: !item.editing } : item
      )
    );
  };

  /**
   * 商品名の変更
   */
  const updateItemName = (id: string, name: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, name } : item))
    );
  };

  /**
   * 数量の変更
   */
  const updateItemQuantity = (id: string, quantity: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, quantity } : item))
    );
  };

  /**
   * 価格の変更
   */
  const updateItemPrice = (id: string, price: number) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, price } : item))
    );
  };

  /**
   * 賞味期限日数の変更
   */
  const updateExpiryDays = (id: string, days: number) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, expiryDays: days, expiryDateSet: true }
          : item
      )
    );
  };

  /**
   * カレンダーを開く
   */
  const openDatePicker = (id: string) => {
    setSelectedItemId(id);
    const item = items.find((i) => i.id === id);
    if (item) {
      const purchaseDate =
        scanType === "receipt" && scanData?.metadata?.purchaseDate
          ? new Date(scanData.metadata.purchaseDate as string)
          : new Date();
      // 時刻を00:00:00にリセット
      purchaseDate.setHours(0, 0, 0, 0);
      const expiryDate = new Date(purchaseDate);
      expiryDate.setDate(expiryDate.getDate() + item.expiryDays);
      setSelectedDate(expiryDate);
    }
    setShowDatePicker(true);
  };

  /**
   * 日付選択時のハンドラー
   */
  const onDateChange = (event: any, date?: Date) => {
    // Androidの場合は即座にモーダルを閉じる
    if (Platform.OS === "android") {
      setShowDatePicker(false);
    }

    // iOSの場合は日付を更新するだけ（決定ボタンで閉じる）
    if (date) {
      setSelectedDate(date);

      // Androidの場合は即座に反映
      if (Platform.OS === "android" && selectedItemId) {
        const purchaseDate =
          scanType === "receipt" && scanData?.metadata?.purchaseDate
            ? new Date(scanData.metadata.purchaseDate as string)
            : new Date();
        // 時刻を00:00:00にリセットして日数を計算
        purchaseDate.setHours(0, 0, 0, 0);
        const selectedDateNormalized = new Date(date);
        selectedDateNormalized.setHours(0, 0, 0, 0);
        const days = Math.round(
          (selectedDateNormalized.getTime() - purchaseDate.getTime()) /
            (1000 * 60 * 60 * 24)
        );
        updateExpiryDays(selectedItemId, days);
      }
    }
  };

  /**
   * 冷蔵庫に保存
   */
  const handleSaveToFridge = async () => {
    try {
      setSaving(true);

      const selectedItems = items.filter((item) => item.selected);

      if (selectedItems.length === 0) {
        setToastMessage(t("scanResult.selectAtLeastOne"));
        setToastType("error");
        setShowToast(true);
        return;
      }

      // 各アイテムを冷蔵庫に追加（コンテキスト経由でAPI/ローカルに保存）
      for (let i = 0; i < selectedItems.length; i++) {
        const item = selectedItems[i];

        let expiryDate: string | null = null;
        if (item.expiryDateSet) {
          const purchaseDate =
            scanType === "receipt" && scanData?.metadata?.purchaseDate
              ? new Date(scanData.metadata.purchaseDate as string)
              : new Date();
          purchaseDate.setHours(0, 0, 0, 0);
          const calculatedDate = new Date(purchaseDate);
          calculatedDate.setDate(calculatedDate.getDate() + item.expiryDays);
          expiryDate = `${calculatedDate.getFullYear()}-${String(
            calculatedDate.getMonth() + 1
          ).padStart(2, "0")}-${String(calculatedDate.getDate()).padStart(
            2,
            "0"
          )}`;
        }

        await addFridgeItem({
          name: item.name,
          category: mapCategory(item.category),
          quantity: item.quantity,
          expiry: expiryDate,
          freshness: 100,
          image: "",
          aiRecommended: true,
        });
      }

      // 追加したアイテムをリストから削除
      const selectedItemIds = selectedItems.map((item) => item.id);
      const remainingItems = items.filter(
        (item) => !selectedItemIds.includes(item.id)
      );
      setItems(remainingItems);

      // すべてのアイテムを追加完了した場合
      if (remainingItems.length === 0) {
        setAllItemsAdded(true);
        setAddedItemsCount(selectedItems.length);
      } else {
        // 一部のみ追加した場合はトーストを表示
        setToastMessage(
          t("scanResult.addedPartial", { count: selectedItems.length })
        );
        setToastType("success");
        setShowToast(true);
      }
    } catch (error: any) {
      console.error("Save Error:", error);
      setToastMessage(error.message || t("scanResult.saveFailed"));
      setToastType("error");
      setShowToast(true);
    } finally {
      setSaving(false);
    }
  };

  /**
   * カテゴリーマッピング
   */
  const mapCategory = (category: string): FoodCategory => {
    const mapping: { [key: string]: FoodCategory } = {
      野菜: "野菜",
      果物: "果物",
      肉類: "肉",
      魚類: "魚",
      乳製品: "乳製品",
      調味料: "調味料",
      加工食品: "加工食品",
      飲料: "飲料",
      その他: "その他",
    };
    return mapping[category] || "その他";
  };

  const selectedCount = items.filter((item) => item.selected).length;
  const hasItems = items.length > 0;
  // スキャン失敗の判定: errorMessageがある場合、またはrawDataがなくてitemsも空の場合
  const isScanFailed = !!errorMessage || (!rawData && !hasItems);

  return (
    <View
      className={`flex-1 ${
        isDark ? "bg-background-dark" : "bg-background-light"
      }`}
    >
      {/* ヘッダー */}
      <View
        className={`px-4 pb-4 border-b ${
          isDark
            ? "bg-background-dark border-white/10"
            : "bg-white border-gray-200"
        }`}
        style={{ paddingTop: insets.top + 12 }}
      >
        <View className="flex-row items-center justify-between mb-3">
          <TouchableOpacity
            onPress={() => router.back()}
            className="flex-row items-center gap-2"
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
        </View>

        <View>
          <Text
            className={`text-2xl font-bold mb-1 ${
              isDark ? "text-white" : "text-gray-900"
            }`}
          >
            {t("scanResult.title")}
          </Text>
          {hasItems && (
            <Text
              className={`text-sm ${
                isDark ? "text-gray-400" : "text-gray-600"
              }`}
            >
              {t("scanResult.itemsRecognized", { count: items.length })}
            </Text>
          )}
        </View>

        {/* レシートメタデータ表示削除（レシート機能撤廃） */}
        {false && (
          <View
            className={`mt-3 p-3 rounded-lg ${
              isDark ? "bg-white/5" : "bg-gray-50"
            }`}
          >
            {false && (
              <View className="flex-row items-center gap-2 mb-1">
                <MaterialCommunityIcons
                  name="store"
                  size={16}
                  color={isDark ? "#9ca3af" : "#6b7280"}
                />
                <Text
                  className={`text-sm font-medium ${
                    isDark ? "text-gray-300" : "text-gray-700"
                  }`}
                >
                  {scanData?.metadata?.store}
                </Text>
              </View>
            )}
            {scanData?.metadata?.purchaseDate && (
              <View className="flex-row items-center gap-2">
                <MaterialCommunityIcons
                  name="calendar"
                  size={16}
                  color={isDark ? "#9ca3af" : "#6b7280"}
                />
                <Text
                  className={`text-sm ${
                    isDark ? "text-gray-400" : "text-gray-600"
                  }`}
                >
                  {scanData?.metadata?.purchaseDate}
                </Text>
              </View>
            )}
          </View>
        )}
      </View>

      {/* アイテムリスト */}
      <ScrollView className="flex-1 px-4 py-4">
        {isScanFailed || !hasItems ? (
          allItemsAdded ? (
            // すべての食材を追加完了した画面
            <View className="flex-1 items-center justify-center py-20 px-6">
              <View className="w-32 h-32 rounded-full bg-primary/20 items-center justify-center mb-6">
                <MaterialCommunityIcons
                  name="check-circle"
                  size={80}
                  color="#2bee7c"
                />
              </View>
              <Text
                className={`text-2xl font-bold mb-2 text-center ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
              >
                {t("scanResult.addSuccess")}
              </Text>
              <Text
                className={`text-base text-center mb-8 ${
                  isDark ? "text-gray-400" : "text-gray-600"
                }`}
              >
                {t("scanResult.addSuccessDesc", { count: addedItemsCount })}
              </Text>

              {/* ボタングループ */}
              <View className="w-full gap-3">
                <TouchableOpacity
	                  onPress={() =>
	                    router.replace({
	                      pathname: "/(tabs)",
	                      // 同じ値だと Home 側の useEffect が発火しないため、毎回ユニーク値を渡す
	                      params: { openCamera: String(Date.now()) },
	                    } as any)
	                  }
	                  className="py-4 rounded-xl bg-primary items-center"
	                >
                  <View className="flex-row items-center gap-2">
                    <MaterialCommunityIcons
                      name="camera"
                      size={24}
                      color="#111814"
                    />
                    <Text className="text-gray-900 font-bold text-base">
                      {t("scanResult.continueScan")}
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => router.replace("/(tabs)/fridge" as any)}
                  className={`py-4 rounded-xl items-center border-2 ${
                    isDark
                      ? "border-primary/50 bg-white/5"
                      : "border-primary bg-white"
                  }`}
                >
                  <View className="flex-row items-center gap-2">
                    <MaterialCommunityIcons
                      name="fridge"
                      size={24}
                      color="#2bee7c"
                    />
                    <Text className="text-primary font-bold text-base">
                      {t("scanResult.viewFridge")}
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => router.replace("/(tabs)" as any)}
                  className={`py-3 rounded-xl items-center ${
                    isDark ? "bg-white/10" : "bg-gray-100"
                  }`}
                >
                  <Text
                    className={`font-bold text-base ${
                      isDark ? "text-white" : "text-gray-900"
                    }`}
                  >
                    {t("scanResult.goHome")}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            // 認識できませんでした画面
            <View className="flex-1 items-center justify-center py-20 px-6">
              <View
                className={`w-24 h-24 rounded-full items-center justify-center mb-6 ${
                  isDark ? "bg-white/10" : "bg-gray-100"
                }`}
              >
                <MaterialCommunityIcons
                  name="camera-off"
                  size={48}
                  color={isDark ? "#9ca3af" : "#6b7280"}
                />
              </View>
              <Text
                className={`text-xl font-bold mb-3 text-center ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
              >
                {errorMessage
                  ? t("scanResult.scanFailedTitle")
                  : t("scanResult.notRecognized")}
              </Text>
              <Text
                className={`text-base text-center mb-6 ${
                  isDark ? "text-gray-400" : "text-gray-600"
                }`}
              >
                {errorMessage
                  ? scanType === "ingredients"
                    ? t("scanResult.scanFailedIngredientDesc")
                    : t("scanResult.scanFailedReceiptDesc")
                  : scanType === "ingredients"
                  ? t("scanResult.notRecognizedIngredientDesc")
                  : t("scanResult.receiptDesc")}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  // カメラ画面に遷移
	                  router.replace({
	                    pathname: "/(tabs)",
	                    // 同じ値だと Home 側の useEffect が発火しないため、毎回ユニーク値を渡す
	                    params: { openCamera: String(Date.now()) },
	                  } as any);
	                }}
	                className="px-6 py-3 rounded-lg bg-primary mb-3"
	              >
                <Text className="text-gray-900 font-bold text-base">
                  {t("scanResult.retakePhoto")}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => router.push("/add-item")}
                className={`px-6 py-3 rounded-lg border ${
                  isDark
                    ? "border-white/20 bg-white/5"
                    : "border-gray-300 bg-white"
                }`}
              >
                <Text
                  className={`font-bold text-base ${
                    isDark ? "text-white" : "text-gray-900"
                  }`}
                >
                  {t("scanResult.manualAdd")}
                </Text>
              </TouchableOpacity>
            </View>
          )
        ) : (
          items.map((item) => (
            <View
              key={item.id}
              className={`mb-3 rounded-xl p-4 border ${
                item.selected
                  ? isDark
                    ? "bg-white/5 border-primary/30"
                    : "bg-white border-primary/30"
                  : isDark
                  ? "bg-white/5 border-white/10"
                  : "bg-white border-gray-200"
              }`}
            >
              <View className="flex-row items-start gap-3">
                {/* チェックボックス */}
                <TouchableOpacity
                  onPress={() => toggleItemSelection(item.id)}
                  className="pt-1"
                >
                  <View
                    className={`w-6 h-6 rounded border-2 items-center justify-center ${
                      item.selected
                        ? "bg-primary border-primary"
                        : isDark
                        ? "border-gray-500"
                        : "border-gray-400"
                    }`}
                  >
                    {item.selected && (
                      <MaterialCommunityIcons
                        name="check"
                        size={18}
                        color="#111814"
                      />
                    )}
                  </View>
                </TouchableOpacity>

                {/* アイテム情報 */}
                <View className="flex-1">
                  {/* 商品名 */}
                  {item.editing ? (
                    <TextInput
                      value={item.name}
                      onChangeText={(text) => updateItemName(item.id, text)}
                      className={`text-base font-bold mb-1 px-2 py-1 rounded border ${
                        isDark
                          ? "text-white bg-white/10 border-white/20"
                          : "text-gray-900 bg-gray-50 border-gray-300"
                      }`}
                      placeholderTextColor={isDark ? "#9ca3af" : "#6b7280"}
                    />
                  ) : (
                    <Text
                      className={`text-base font-bold mb-1 ${
                        isDark ? "text-white" : "text-gray-900"
                      }`}
                    >
                      {item.name}
                    </Text>
                  )}

                  <View className="flex-row items-center gap-4 mb-2 flex-wrap">
                    {/* 数量 */}
                    <View className="flex-row items-center gap-1.5">
                      <Text
                        className={`text-xs font-medium ${
                          isDark ? "text-gray-400" : "text-gray-600"
                        }`}
                      >
                        {t("scanResult.quantityLabel")}
                      </Text>
                      {item.editing ? (
                        <TextInput
                          value={item.quantity}
                          onChangeText={(text) =>
                            updateItemQuantity(item.id, text)
                          }
                          placeholder={t("scanResult.quantityPlaceholder")}
                          className={`text-xs px-2 py-1 rounded border min-w-[80px] ${
                            isDark
                              ? "text-gray-300 bg-white/10 border-white/20"
                              : "text-gray-700 bg-gray-50 border-gray-300"
                          }`}
                          placeholderTextColor={isDark ? "#9ca3af" : "#6b7280"}
                        />
                      ) : (
                        <View
                          className={`px-2 py-0.5 rounded ${
                            isDark ? "bg-blue-500/20" : "bg-blue-50"
                          }`}
                        >
                          <Text
                            className={`text-xs font-bold ${
                              isDark ? "text-blue-300" : "text-blue-700"
                            }`}
                          >
                            {item.quantity}
                          </Text>
                        </View>
                      )}
                    </View>

                    {/* カテゴリー */}
                    <View className="flex-row items-center gap-1">
                      <MaterialCommunityIcons
                        name="shape"
                        size={14}
                        color={isDark ? "#9ca3af" : "#6b7280"}
                      />
                      <Text
                        className={`text-xs ${
                          isDark ? "text-gray-400" : "text-gray-600"
                        }`}
                      >
                        {getCategoryLabel(item.category)}
                      </Text>
                    </View>

                    {/* 価格（レシートスキャンの場合） */}
                    {scanType === "receipt" && item.price !== undefined && (
                      <View className="flex-row items-center gap-1">
                        <MaterialCommunityIcons
                          name="currency-jpy"
                          size={14}
                          color={isDark ? "#9ca3af" : "#6b7280"}
                        />
                        {item.editing ? (
                          <TextInput
                            value={String(item.price)}
                            onChangeText={(text) => {
                              const price = parseInt(text) || 0;
                              updateItemPrice(item.id, price);
                            }}
                            keyboardType="numeric"
                            className={`text-xs font-bold px-2 py-1 rounded border min-w-[60px] ${
                              isDark
                                ? "text-gray-300 bg-white/10 border-white/20"
                                : "text-gray-700 bg-gray-50 border-gray-300"
                            }`}
                            placeholderTextColor={
                              isDark ? "#9ca3af" : "#6b7280"
                            }
                          />
                        ) : (
                          <Text
                            className={`text-xs font-bold ${
                              isDark ? "text-gray-300" : "text-gray-700"
                            }`}
                          >
                            ¥{item.price.toLocaleString()}
                          </Text>
                        )}
                      </View>
                    )}
                  </View>

                  {/* 賞味期限設定 */}
                  <View className="flex-row items-center gap-2 flex-wrap">
                    <MaterialCommunityIcons
                      name="calendar-clock"
                      size={16}
                      color="#2bee7c"
                    />
                    <Text
                      className={`text-xs font-medium ${
                        isDark ? "text-gray-400" : "text-gray-600"
                      }`}
                    >
                      {t("scanResult.expiryLabel")}
                    </Text>
                    <View className="flex-row items-center gap-2">
                      {item.expiryDateSet && (
                        <>
                          <TouchableOpacity
                            onPress={() =>
                              updateExpiryDays(
                                item.id,
                                Math.max(1, item.expiryDays - 1)
                              )
                            }
                            className={`w-7 h-7 rounded items-center justify-center ${
                              isDark ? "bg-white/10" : "bg-gray-100"
                            }`}
                          >
                            <MaterialCommunityIcons
                              name="minus"
                              size={16}
                              color={isDark ? "#fff" : "#111814"}
                            />
                          </TouchableOpacity>
                          <View
                            className={`px-3 py-1 rounded ${
                              isDark ? "bg-white/10" : "bg-gray-100"
                            }`}
                          >
                            <Text
                              className={`text-sm font-bold ${
                                isDark ? "text-white" : "text-gray-900"
                              }`}
                            >
                              {t("scanResult.daysLater", {
                                days: item.expiryDays,
                              })}
                            </Text>
                          </View>
                          <TouchableOpacity
                            onPress={() =>
                              updateExpiryDays(item.id, item.expiryDays + 1)
                            }
                            className={`w-7 h-7 rounded items-center justify-center ${
                              isDark ? "bg-white/10" : "bg-gray-100"
                            }`}
                          >
                            <MaterialCommunityIcons
                              name="plus"
                              size={16}
                              color={isDark ? "#fff" : "#111814"}
                            />
                          </TouchableOpacity>
                        </>
                      )}
                      <TouchableOpacity
                        onPress={() => openDatePicker(item.id)}
                        className={`px-3 py-1.5 rounded flex-row items-center gap-1 ${
                          item.expiryDateSet
                            ? isDark
                              ? "bg-primary/20"
                              : "bg-primary/10"
                            : "bg-primary"
                        }`}
                      >
                        <MaterialCommunityIcons
                          name="calendar"
                          size={16}
                          color={item.expiryDateSet ? "#2bee7c" : "#111814"}
                        />
                        <Text
                          className={`text-xs font-bold ${
                            item.expiryDateSet
                              ? "text-primary"
                              : "text-gray-900"
                          }`}
                        >
                          {item.expiryDateSet
                            ? t("common.change")
                            : t("common.selectDate")}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>

                {/* 編集ボタン */}
                <TouchableOpacity
                  onPress={() => toggleItemEditing(item.id)}
                  className="pt-1"
                >
                  <MaterialCommunityIcons
                    name={item.editing ? "check-circle" : "pencil"}
                    size={24}
                    color={
                      item.editing ? "#2bee7c" : isDark ? "#9ca3af" : "#6b7280"
                    }
                  />
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* ボトムバー */}
      {hasItems && (
        <View
          className={`px-4 py-4 border-t ${
            isDark
              ? "bg-background-dark border-white/10"
              : "bg-white border-gray-200"
          }`}
          style={{ paddingBottom: insets.bottom + 16 }}
        >
          <View className="flex-row items-center justify-between mb-3">
            <Text
              className={`text-sm ${
                isDark ? "text-gray-400" : "text-gray-600"
              }`}
            >
              {t("scanResult.selectedCount", { count: selectedCount })}
            </Text>
            <TouchableOpacity
              onPress={() => {
                const allSelected = items.every((item) => item.selected);
                setItems((prev) =>
                  prev.map((item) => ({ ...item, selected: !allSelected }))
                );
              }}
            >
              <Text className="text-primary text-sm font-bold">
                {items.every((item) => item.selected)
                  ? t("scanResult.deselectAll")
                  : t("scanResult.selectAll")}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={handleSaveToFridge}
            disabled={saving || selectedCount === 0}
            className={`py-4 rounded-lg items-center ${
              saving || selectedCount === 0 ? "bg-gray-400" : "bg-primary"
            }`}
          >
            <Text className="text-gray-900 font-bold text-base">
              {saving
                ? t("scanResult.saving")
                : t("scanResult.addToFridge", { count: selectedCount })}
            </Text>
          </TouchableOpacity>
        </View>
      )}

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
                  {t("scanResult.selectExpiryDate")}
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
                value={selectedDate}
                mode="date"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={onDateChange}
                minimumDate={(() => {
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  return today;
                })()}
                locale={locale === "en" ? "en-US" : "ja-JP"}
                themeVariant={isDark ? "dark" : "light"}
                textColor={isDark ? "#ffffff" : "#000000"}
                style={{ backgroundColor: "transparent" }}
              />
              {Platform.OS === "ios" && (
                <TouchableOpacity
                  onPress={() => {
                    setShowDatePicker(false);
                    // iOS版で決定ボタンを押したときに日付を反映
                    if (selectedItemId) {
                      const purchaseDate =
                        scanType === "receipt" &&
                        scanData?.metadata?.purchaseDate
                          ? new Date(scanData.metadata.purchaseDate as string)
                          : new Date();
                      // 時刻を00:00:00にリセットして日数を計算
                      purchaseDate.setHours(0, 0, 0, 0);
                      const selectedDateNormalized = new Date(selectedDate);
                      selectedDateNormalized.setHours(0, 0, 0, 0);
                      const days = Math.round(
                        (selectedDateNormalized.getTime() -
                          purchaseDate.getTime()) /
                          (1000 * 60 * 60 * 24)
                      );
                      updateExpiryDays(selectedItemId, days);
                    }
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
        duration={toastType === "success" ? 0 : 3000}
        onHide={() => setShowToast(false)}
        actions={
          toastType === "success"
            ? [
                {
                  label: t("scanResult.continueScan"),
                  onPress: () => {
                    setShowToast(false);
	                    router.replace({
	                      pathname: "/(tabs)",
	                      // 同じ値だと Home 側の useEffect が発火しないため、毎回ユニーク値を渡す
	                      params: { openCamera: String(Date.now()) },
	                    } as any);
	                  },
	                },
                {
                  label: t("scanResult.goHome"),
                  onPress: () => {
                    setShowToast(false);
                    router.replace("/(tabs)" as any);
                  },
                },
              ]
            : undefined
        }
      />
    </View>
  );
}
