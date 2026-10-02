/**
 * Information Storage Service
 * お知らせ・ニュースの保存・管理サービス
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as authService from "./authService";

export interface Information {
  id: string;
  type: "release" | "update" | "feature" | "general";
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  actionUrl?: string;
}

/**
 * ユーザーごとのストレージキーを取得
 */
async function getStorageKey(): Promise<string> {
  try {
    const user = await authService.getCurrentUser();
    if (!user || !user.id) {
      return "@smart_chef:information:guest"; // ゲストユーザー用のキー
    }
    return `@smart_chef:information:${user.id}`;
  } catch (error) {
    console.error("Failed to get user ID for storage key:", error);
    return "@smart_chef:information:guest"; // エラー時もゲストキーを返す
  }
}

/**
 * すべての情報を取得
 */
export async function getAllInformation(): Promise<Information[]> {
  try {
    const storageKey = await getStorageKey();
    const data = await AsyncStorage.getItem(storageKey);
    if (!data) {
      return [];
    }
    const information: Information[] = JSON.parse(data);
    // 日付順（新しい順）にソート
    return information.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch (error) {
    console.error("Failed to load information:", error);
    return [];
  }
}

/**
 * 情報を追加
 */
export async function addInformation(
  information: Omit<Information, "read" | "createdAt"> & { id?: string }
): Promise<void> {
  try {
    const storageKey = await getStorageKey();
    const allInfo = await getAllInformation();

    // 同じIDのお知らせが既に存在するかチェック
    const infoId =
      information.id ||
      `info_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const existingIds = allInfo.map((info) => info.id);
    if (existingIds.includes(infoId)) {
      // 既に存在する場合は追加しない
      return;
    }

    const newInfo: Information = {
      ...information,
      id: infoId,
      read: false,
      createdAt: new Date().toISOString(),
    };
    allInfo.unshift(newInfo);
    await AsyncStorage.setItem(storageKey, JSON.stringify(allInfo));
  } catch (error) {
    console.error("Failed to add information:", error);
    throw error;
  }
}

/**
 * 情報を既読にする
 */
export async function markAsRead(informationId: string): Promise<void> {
  try {
    const storageKey = await getStorageKey();
    const allInfo = await getAllInformation();
    const updated = allInfo.map((info) =>
      info.id === informationId ? { ...info, read: true } : info
    );
    await AsyncStorage.setItem(storageKey, JSON.stringify(updated));
  } catch (error) {
    console.error("Failed to mark information as read:", error);
    throw error;
  }
}

/**
 * すべての情報を既読にする
 */
export async function markAllAsRead(): Promise<void> {
  try {
    const storageKey = await getStorageKey();
    const allInfo = await getAllInformation();
    const updated = allInfo.map((info) => ({ ...info, read: true }));
    await AsyncStorage.setItem(storageKey, JSON.stringify(updated));
  } catch (error) {
    console.error("Failed to mark all information as read:", error);
    throw error;
  }
}

/**
 * 情報を削除
 */
export async function deleteInformation(informationId: string): Promise<void> {
  try {
    const storageKey = await getStorageKey();
    const allInfo = await getAllInformation();
    const filtered = allInfo.filter((info) => info.id !== informationId);
    await AsyncStorage.setItem(storageKey, JSON.stringify(filtered));
  } catch (error) {
    console.error("Failed to delete information:", error);
    throw error;
  }
}

/**
 * 未読情報数を取得
 */
export async function getUnreadCount(): Promise<number> {
  try {
    const allInfo = await getAllInformation();
    return allInfo.filter((info) => !info.read).length;
  } catch (error) {
    console.error("Failed to get unread count:", error);
    return 0;
  }
}

/**
 * すべての情報を削除
 */
export async function clearAllInformation(): Promise<void> {
  try {
    const storageKey = await getStorageKey();
    await AsyncStorage.removeItem(storageKey);
  } catch (error) {
    console.error("Failed to clear information:", error);
    throw error;
  }
}

/**
 * ログアウト時に現在のユーザーの情報をクリア
 * （実際にはストレージキーが変わるので自動的に分離されるが、明示的にクリアすることも可能）
 */
export async function clearCurrentUserInformation(): Promise<void> {
  try {
    const storageKey = await getStorageKey();
    if (storageKey) {
      await AsyncStorage.removeItem(storageKey);
    }
  } catch (error) {
    console.error("Failed to clear current user information:", error);
  }
}
