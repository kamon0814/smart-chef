/**
 * Shopping List Screen
 * 買い物リスト画面（実データ連携）
 */

import { useLocale } from "@/hooks/useLocale";
import { t } from "@/i18n";
import { AppBannerAd, APP_BANNER_HEIGHT } from "@/components/ads/BannerAd";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useShopping } from "../../contexts/ShoppingContext";
import { useColorScheme } from "../../hooks/use-color-scheme";

export default function ShoppingListScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  useLocale();
  const insets = useSafeAreaInsets();

  const {
    items,
    loading,
    addItem: addShoppingItem,
    toggleCheck,
    removeItem,
    updateItem,
    clearChecked,
    reload,
  } = useShopping();

  const [refreshing, setRefreshing] = useState(false);
  const [newItemName, setNewItemName] = useState("");
  const [editingName, setEditingName] = useState<number | string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [pendingKeys, setPendingKeys] = useState<Record<string, boolean>>({});
  // 更新待ちの間は操作結果を先に表示し、失敗した場合は Context の値に戻す。
  const [optimisticHidden, setOptimisticHidden] = useState<
    Record<string, boolean>
  >({});
  const [optimisticChecked, setOptimisticChecked] = useState<
    Record<string, boolean>
  >({});
  const [isBannerVisible, setIsBannerVisible] = useState(false);

  const isPending = (key: string) => !!pendingKeys[key];

  const withPending = async (key: string, fn: () => Promise<void>) => {
    if (pendingKeys[key]) return;
    setPendingKeys((prev) => ({ ...prev, [key]: true }));
    try {
      await fn();
    } finally {
      setPendingKeys((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  const handleAddItem = async () => {
    if (!newItemName.trim()) return;
    if (isAdding) return;

    setIsAdding(true);
    try {
      await addShoppingItem({
        name: newItemName.trim(),
        quantity: `1${t("common.items")}`,
        category: t("fridge.categoryOther"),
        checked: false,
      });
      setNewItemName("");
    } catch (error) {
      console.log("Add item error:", error);
      Alert.alert(t("common.error"), t("shopping.addFailed"));
      await reload();
    } finally {
      setIsAdding(false);
    }
  };

  const handleToggleCheck = async (id: number | string) => {
    const key = `toggle:${String(id)}`;
    const idKey = String(id);
    const current = items.find((i) => String(i.id) === idKey);
    if (current) {
      // show checkmark briefly before moving item
      setTimeout(() => {
        setOptimisticChecked((prev) => ({
          ...prev,
          [idKey]: !current.checked,
        }));
      }, 120);
    }
    await withPending(key, async () => {
      try {
        await toggleCheck(id);
      } catch (error) {
        console.log("Toggle check error:", error);
        setOptimisticChecked((prev) => {
          const next = { ...prev };
          delete next[idKey];
          return next;
        });
        await reload();
      }
    });
  };

  const handleDeleteItem = async (id: number | string) => {
    const key = `remove:${String(id)}`;
    setOptimisticHidden((prev) => ({ ...prev, [String(id)]: true }));
    await withPending(key, async () => {
      try {
        await removeItem(id);
      } catch (error) {
        console.log("Delete item error:", error);
        setOptimisticHidden((prev) => {
          const next = { ...prev };
          delete next[String(id)];
          return next;
        });
        Alert.alert(t("common.error"), t("shopping.deleteFailed"));
        await reload();
      }
    });
  };

  const handleUpdateName = async (id: number | string, name: string) => {
    if (!name.trim()) return;

    const key = `update:${String(id)}`;
    await withPending(key, async () => {
      try {
        await updateItem(id, { name: name.trim() });
        setEditingName(null);
      } catch (error) {
        console.log("Update name error:", error);
        Alert.alert(t("common.error"), t("shopping.updateFailed"));
        await reload();
      }
    });
  };

  const handleIncreaseQuantity = async (id: number | string) => {
    const key = `qty:${String(id)}`;
    await withPending(key, async () => {
      try {
        const item = items.find((i) => i.id === id);
        if (!item) return;

        const currentNum = parseInt(String(item.quantity), 10) || 1;
        await updateItem(id, {
          quantity: `${currentNum + 1}${t("common.items")}`,
        });
      } catch (error) {
        console.log("Increase quantity error:", error);
        await reload();
      }
    });
  };

  const handleDecreaseQuantity = async (id: number | string) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;

    const currentNum = parseInt(String(item.quantity), 10) || 1;
    if (currentNum <= 1) return;

    const key = `qty:${String(id)}`;
    await withPending(key, async () => {
      try {
        await updateItem(id, {
          quantity: `${currentNum - 1}${t("common.items")}`,
        });
      } catch (error) {
        console.log("Decrease quantity error:", error);
        await reload();
      }
    });
  };

  const handleClearChecked = async () => {
    const checkedCount = items.filter((item) => item.checked).length;
    if (checkedCount === 0) return;

    const key = "clearChecked";
    const checkedIds = items
      .filter((item) => item.checked)
      .map((item) => String(item.id));
    setOptimisticHidden((prev) => {
      const next = { ...prev };
      for (const id of checkedIds) next[id] = true;
      return next;
    });
    await withPending(key, async () => {
      try {
        await clearChecked();
      } catch (error) {
        console.log("Clear checked error:", error);
        setOptimisticHidden((prev) => {
          const next = { ...prev };
          for (const id of checkedIds) delete next[id];
          return next;
        });
        Alert.alert(t("common.error"), t("shopping.deleteFailed"));
        await reload();
      }
    });
  };

  const visibleItems = items
    .map((item) => {
      const idKey = String(item.id);
      if (optimisticChecked[idKey] === undefined) return item;
      return { ...item, checked: optimisticChecked[idKey] };
    })
    .filter((item) => !optimisticHidden[String(item.id)]);
  const visibleChecked = visibleItems.filter((item) => item.checked);
  const visibleUnchecked = visibleItems.filter((item) => !item.checked);

  return (
    <KeyboardAvoidingView
      className="flex-1"
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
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
                {t("shopping.title")}
              </Text>
              <View className="w-10" />
            </View>
          </View>

          {/* Add Item Input */}
          <View className="px-4 mt-4 flex-row gap-2">
            <TextInput
              value={newItemName}
              onChangeText={setNewItemName}
              placeholder={t("shopping.addPlaceholder")}
              placeholderTextColor={isDark ? "#9ca3af" : "#6b7280"}
              className={`flex-1 px-4 py-3 rounded-lg ${
                isDark ? "bg-white/5 text-white" : "bg-gray-100 text-gray-900"
              }`}
              onSubmitEditing={handleAddItem}
            />
            <TouchableOpacity
              onPress={handleAddItem}
              disabled={isAdding}
              className="w-12 h-12 items-center justify-center rounded-lg bg-primary"
              style={{ opacity: isAdding ? 0.6 : 1 }}
            >
              {isAdding ? (
                <ActivityIndicator size="small" color="#111814" />
              ) : (
                <MaterialCommunityIcons name="plus" size={24} color="#111814" />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Content */}
        <ScrollView
          className="flex-1 p-4"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#2bee7c"
            />
          }
          contentContainerStyle={{
            paddingBottom: (isBannerVisible ? APP_BANNER_HEIGHT : 0) + 24,
          }}
        >
          {loading ? (
            <View className="flex-1 items-center justify-center py-20">
              <ActivityIndicator size="large" color="#2bee7c" />
            </View>
          ) : items.length === 0 ? (
            <View className="flex-1 items-center justify-center py-20 px-6">
              <View className="w-24 h-24 rounded-full bg-primary/10 items-center justify-center mb-6">
                <MaterialCommunityIcons
                  name="cart-outline"
                  size={48}
                  color="#2bee7c"
                />
              </View>
              <Text
                className={`text-xl font-bold mb-3 text-center ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
              >
                {t("shopping.emptyList")}
              </Text>
              <Text
                className={`text-base text-center ${
                  isDark ? "text-gray-400" : "text-gray-600"
                }`}
              >
                {t("shopping.emptyListDesc")}
              </Text>
            </View>
          ) : (
            <>
              {/* Unchecked Items */}
              {visibleUnchecked.length > 0 && (
                <View className="mb-6">
                  <Text
                    className={`text-sm font-bold uppercase tracking-wider mb-3 ${
                      isDark ? "text-gray-400" : "text-gray-500"
                    }`}
                  >
                    {t("shopping.toBuy")} ({visibleUnchecked.length})
                  </Text>
                  {visibleUnchecked.map((item) => (
                    <View
                      key={item.id}
                      className={`mb-3 p-4 rounded-xl border ${
                        isDark
                          ? "bg-white/5 border-white/10"
                          : "bg-white border-gray-200"
                      }`}
                    >
                      <View className="flex-row items-center gap-3">
                        <TouchableOpacity
                          onPress={() => handleToggleCheck(item.id)}
                          disabled={isPending(`toggle:${String(item.id)}`)}
                          className={`w-6 h-6 rounded border-2 items-center justify-center ${
                            isPending(`toggle:${String(item.id)}`)
                              ? "bg-primary border-primary"
                              : isDark
                              ? "border-gray-500"
                              : "border-gray-400"
                          }`}
                          style={{
                            opacity: isPending(`toggle:${String(item.id)}`)
                              ? 0.6
                              : 1,
                          }}
                        >
                          {isPending(`toggle:${String(item.id)}`) ? (
                            <MaterialCommunityIcons
                              name="check"
                              size={18}
                              color="#111814"
                            />
                          ) : null}
                        </TouchableOpacity>
                        <View className="flex-1">
                          {editingName === item.id ? (
                            <TextInput
                              defaultValue={item.name}
                              autoFocus
                              onEndEditing={(e) =>
                                handleUpdateName(item.id, e.nativeEvent.text)
                              }
                              onSubmitEditing={(e) =>
                                handleUpdateName(item.id, e.nativeEvent.text)
                              }
                              className={`text-base font-bold px-2 py-1 rounded ${
                                isDark
                                  ? "bg-white/10 text-white"
                                  : "bg-gray-100 text-gray-900"
                              }`}
                            />
                          ) : (
                            <TouchableOpacity
                              onPress={() => setEditingName(item.id)}
                            >
                              <Text
                                className={`text-base font-bold ${
                                  isDark ? "text-white" : "text-gray-900"
                                }`}
                              >
                                {item.name}
                              </Text>
                            </TouchableOpacity>
                          )}
                          <View className="flex-row items-center gap-2 mt-1">
                            <TouchableOpacity
                              onPress={() => handleDecreaseQuantity(item.id)}
                              disabled={isPending(`qty:${String(item.id)}`)}
                              className={`w-7 h-7 items-center justify-center rounded ${
                                isDark ? "bg-white/10" : "bg-gray-200"
                              }`}
                              style={{
                                opacity: isPending(`qty:${String(item.id)}`)
                                  ? 0.6
                                  : 1,
                              }}
                            >
                              {isPending(`qty:${String(item.id)}`) ? (
                                <ActivityIndicator size="small" color="#9ca3af" />
                              ) : (
                                <MaterialCommunityIcons
                                  name="minus"
                                  size={16}
                                  color={isDark ? "#9ca3af" : "#6b7280"}
                                />
                              )}
                            </TouchableOpacity>
                            <Text
                              className={`text-sm font-bold ${
                                isDark ? "text-gray-300" : "text-gray-700"
                              }`}
                            >
                              {item.quantity}
                            </Text>
                            <TouchableOpacity
                              onPress={() => handleIncreaseQuantity(item.id)}
                              disabled={isPending(`qty:${String(item.id)}`)}
                              className={`w-7 h-7 items-center justify-center rounded ${
                                isDark ? "bg-white/10" : "bg-gray-200"
                              }`}
                              style={{
                                opacity: isPending(`qty:${String(item.id)}`)
                                  ? 0.6
                                  : 1,
                              }}
                            >
                              {isPending(`qty:${String(item.id)}`) ? (
                                <ActivityIndicator size="small" color="#9ca3af" />
                              ) : (
                                <MaterialCommunityIcons
                                  name="plus"
                                  size={16}
                                  color={isDark ? "#9ca3af" : "#6b7280"}
                                />
                              )}
                            </TouchableOpacity>
                          </View>
                        </View>
                        <TouchableOpacity
                          onPress={() => handleDeleteItem(item.id)}
                          disabled={isPending(`remove:${String(item.id)}`)}
                          className={`w-10 h-10 items-center justify-center rounded-lg ${
                            isDark ? "bg-white/10" : "bg-gray-100"
                          }`}
                          style={{
                            opacity: isPending(`remove:${String(item.id)}`)
                              ? 0.6
                              : 1,
                          }}
                        >
                          {isPending(`remove:${String(item.id)}`) ? (
                            <ActivityIndicator size="small" color="#9ca3af" />
                          ) : (
                            <MaterialCommunityIcons
                              name="delete-outline"
                              size={20}
                              color={isDark ? "#9ca3af" : "#6b7280"}
                            />
                          )}
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {/* Checked Items */}
              {visibleChecked.length > 0 && (
                <View>
                  <View className="flex-row items-center justify-between mb-3">
                    <Text
                      className={`text-sm font-bold uppercase tracking-wider ${
                        isDark ? "text-gray-400" : "text-gray-500"
                      }`}
                    >
                      {t("shopping.bought")} ({visibleChecked.length})
                    </Text>
                    <TouchableOpacity
                      onPress={handleClearChecked}
                      disabled={isPending("clearChecked")}
                      className="flex-row items-center gap-1 px-3 py-1.5 rounded-lg bg-red-500/10"
                      style={{
                        opacity: isPending("clearChecked") ? 0.6 : 1,
                      }}
                    >
                      {isPending("clearChecked") ? (
                        <ActivityIndicator size="small" color="#ef4444" />
                      ) : (
                        <MaterialCommunityIcons
                          name="delete"
                          size={16}
                          color="#ef4444"
                        />
                      )}
                      <Text className="text-red-500 font-bold text-xs">
                        {t("common.delete")}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  {visibleChecked.map((item) => (
                    <View
                      key={item.id}
                      className={`mb-3 p-4 rounded-xl border ${
                        isDark
                          ? "bg-white/5 border-white/10"
                          : "bg-gray-50 border-gray-200"
                      }`}
                    >
                      <View className="flex-row items-center gap-3">
                        <TouchableOpacity
                          onPress={() => handleToggleCheck(item.id)}
                          disabled={isPending(`toggle:${String(item.id)}`)}
                          className="w-6 h-6 rounded border-2 bg-primary border-primary items-center justify-center"
                          style={{
                            opacity: isPending(`toggle:${String(item.id)}`)
                              ? 0.6
                              : 1,
                          }}
                        >
                          <MaterialCommunityIcons
                            name="check"
                            size={18}
                            color="#111814"
                          />
                        </TouchableOpacity>
                        <View className="flex-1">
                          <Text
                            className={`text-base font-bold line-through ${
                              isDark ? "text-gray-500" : "text-gray-400"
                            }`}
                          >
                            {item.name}
                          </Text>
                          <Text
                            className={`text-sm mt-1 ${
                              isDark ? "text-gray-600" : "text-gray-500"
                            }`}
                          >
                            {item.quantity}
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => handleDeleteItem(item.id)}
                          disabled={isPending(`remove:${String(item.id)}`)}
                          className={`w-10 h-10 items-center justify-center rounded-lg ${
                            isDark ? "bg-white/10" : "bg-gray-100"
                          }`}
                          style={{
                            opacity: isPending(`remove:${String(item.id)}`)
                              ? 0.6
                              : 1,
                          }}
                        >
                          {isPending(`remove:${String(item.id)}`) ? (
                            <ActivityIndicator size="small" color="#9ca3af" />
                          ) : (
                            <MaterialCommunityIcons
                              name="delete-outline"
                              size={20}
                              color={isDark ? "#9ca3af" : "#6b7280"}
                            />
                          )}
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </>
          )}
        </ScrollView>
        <AppBannerAd onVisibilityChange={setIsBannerVisible} />
      </View>
    </KeyboardAvoidingView>
  );
}
