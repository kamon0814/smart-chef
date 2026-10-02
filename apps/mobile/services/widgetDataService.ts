/**
 * Widget Data Service
 * 冷蔵庫データをネイティブウィジェットと同期するサービス
 */

import { FridgeItem } from "@/types";
import { NativeModules, Platform } from "react-native";
import SharedGroupPreferences from "react-native-shared-group-preferences";

const APP_GROUP_ID = "group.com.smartchef.ai";
const WIDGET_DATA_KEY = "expiringItems";

interface WidgetItem {
  name: string;
  expiry: string;
  daysLeft: number;
  category: string;
}

interface WidgetData {
  items: WidgetItem[];
  updatedAt: string;
}

function calculateDaysLeft(expiryDate: string): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const expiry = new Date(expiryDate);
  expiry.setHours(0, 0, 0, 0);
  const diffMs = expiry.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * 期限切れ/期限間近のアイテムを抽出してウィジェット用にフォーマット
 */
function extractExpiringItems(items: FridgeItem[]): WidgetItem[] {
  return items
    .filter((item) => item.expiry != null)
    .map((item) => ({
      name: item.name,
      expiry: item.expiry!,
      daysLeft: calculateDaysLeft(item.expiry!),
      category: item.category ?? "その他",
    }))
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 10);
}

/**
 * WidgetKit (iOS) / AppWidgetManager (Android) にリロードを要求
 */
async function reloadWidget(): Promise<void> {
  try {
    const { WidgetKitBridge } = NativeModules;
    if (WidgetKitBridge?.reloadAllTimelines) {
      await WidgetKitBridge.reloadAllTimelines();
    }
  } catch {
    // ネイティブモジュールが未実装の場合は無視
  }
}

/**
 * 冷蔵庫アイテムをウィジェットのShared Storageに同期
 */
export async function syncExpiringItems(
  items: FridgeItem[]
): Promise<void> {
  const widgetItems = extractExpiringItems(items);
  const widgetData: WidgetData = {
    items: widgetItems,
    updatedAt: new Date().toISOString(),
  };

  const jsonString = JSON.stringify(widgetData);

  if (Platform.OS === "ios") {
    await SharedGroupPreferences.setItem(
      WIDGET_DATA_KEY,
      jsonString,
      APP_GROUP_ID
    );
  } else if (Platform.OS === "android") {
    await SharedGroupPreferences.setItem(
      WIDGET_DATA_KEY,
      jsonString,
      APP_GROUP_ID,
      { useAndroidSharedPreferences: true }
    );
  }

  await reloadWidget();
}
