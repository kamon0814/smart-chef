/**
 * Notification Service
 * プッシュ通知サービス
 */

import { Platform } from "react-native";
import { getLocales } from "expo-localization";
import { getStoredLocale, type LocalePreference } from "@/hooks/useLocale";
import { setI18nLocale, t } from "@/i18n";

// 通知モジュールをオプショナルにインポート
let Notifications: any = null;
let isNotificationAvailable = false;

const resolveLocale = (pref: LocalePreference): string => {
  if (pref === "system") {
    const deviceLocales = getLocales();
    const lang = deviceLocales?.[0]?.languageCode ?? "ja";
    return lang === "en" ? "en" : "ja";
  }
  return pref;
};

const ensureNotificationLocale = async (): Promise<void> => {
  try {
    const pref = await getStoredLocale();
    setI18nLocale(resolveLocale(pref));
  } catch {
    // fallback to default locale
  }
};

try {
  Notifications = require("expo-notifications");
  isNotificationAvailable = true;

  // 通知の表示設定
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
} catch (error) {
  console.warn(
    "expo-notifications is not available. Notifications will be disabled."
  );
  console.warn(
    "This is normal in development builds without expo-notifications configured."
  );
}

/**
 * 通知権限を要求
 */
export async function requestNotificationPermissions(): Promise<boolean> {
  if (!isNotificationAvailable || !Notifications) {
    console.log("通知機能は利用できません（開発ビルドが必要です）");
    return false;
  }

  try {
    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      console.warn("通知権限が拒否されました");
      return false;
    }

    // Androidの場合は通知チャンネルを設定
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "default",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#2bee7c",
      });
    }

    return true;
  } catch (error) {
    console.error("通知権限エラー:", error);
    return false;
  }
}

/**
 * 賞味期限切れ通知を送信
 */
export async function sendExpiryNotification(
  itemName: string,
  daysUntilExpiry: number
): Promise<void> {
  if (!isNotificationAvailable || !Notifications) {
    console.log("通知機能は利用できません - 賞味期限通知をスキップ");
    return;
  }

  try {
    await ensureNotificationLocale();
    const isExpired = daysUntilExpiry < 0;
    const title = isExpired
      ? t("notification.expiredTitle")
      : t("notification.expiringSoonTitle");
    const body = isExpired
      ? t("notification.expiredBody", { name: itemName })
      : t("notification.expiringSoonBody", {
          name: itemName,
          days: Math.max(0, daysUntilExpiry),
        });

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: { screen: "fridge" },
        sound: true,
      },
      trigger: null,
    });
  } catch (error) {
    console.error("通知送信エラー:", error);
  }
}

/**
 * 通知をタップしたときのリスナーを設定
 */
export function addNotificationResponseListener(
  callback: (response: any) => void
): any {
  if (!isNotificationAvailable || !Notifications) {
    console.log("通知機能は利用できません - リスナー設定をスキップ");
    return { remove: () => {} }; // ダミーのSubscription
  }
  return Notifications.addNotificationResponseReceivedListener(callback);
}

/**
 * 通知受信時のリスナーを設定
 */
export function addNotificationReceivedListener(
  callback: (notification: any) => void
): any {
  if (!isNotificationAvailable || !Notifications) {
    console.log("通知機能は利用できません - リスナー設定をスキップ");
    return { remove: () => {} }; // ダミーのSubscription
  }
  return Notifications.addNotificationReceivedListener(callback);
}

// ============================================
// 賞味期限リマインダー
// ============================================

const EXPIRY_REMINDER_ID = "expiry_reminder";

export interface ExpiryReminderScheduleParams {
  enabled: boolean;
  hour: number;
  minute: number;
  daysBeforeExpiry: 1 | 2 | 3;
}

/**
 * 賞味期限リマインダー通知をキャンセル
 */
export async function cancelExpiryReminderNotifications(): Promise<void> {
  if (!isNotificationAvailable || !Notifications) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(EXPIRY_REMINDER_ID);
  } catch (e) {
    console.warn("cancelExpiryReminder error:", e);
  }
}

/**
 * 賞味期限が指定日数以内のアイテム数を取得
 */
function countItemsExpiringWithin(
  items: { expiry: string | null }[],
  daysBeforeExpiry: number
): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  return items.filter((item) => {
    if (!item.expiry) return false;
    const expiry = new Date(item.expiry);
    expiry.setHours(0, 0, 0, 0);
    const diffMs = expiry.getTime() - now.getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    return diffDays <= daysBeforeExpiry;
  }).length;
}

/**
 * 次回の通知発火日時を計算（今日 or 明日の指定時刻）
 */
function getNextTriggerDate(hour: number, minute: number): Date {
  const now = new Date();
  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    hour,
    minute,
    0
  );
  if (now < today) {
    return today;
  }
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return tomorrow;
}

/**
 * 賞味期限リマインダー通知をスケジュール
 * アプリ起動時や設定・冷蔵庫データ変更時に呼ぶ
 */
export async function scheduleExpiryReminder(
  items: { expiry: string | null }[],
  params: ExpiryReminderScheduleParams
): Promise<void> {
  if (!isNotificationAvailable || !Notifications) return;
  if (!params.enabled) {
    await cancelExpiryReminderNotifications();
    return;
  }

  const count = countItemsExpiringWithin(items, params.daysBeforeExpiry);
  if (count === 0) {
    await cancelExpiryReminderNotifications();
    return;
  }

  try {
    await ensureNotificationLocale();
    await cancelExpiryReminderNotifications();

    const triggerDate = getNextTriggerDate(params.hour, params.minute);
    const body =
      count === 1
        ? t("notification.expiryBodySingle")
        : t("notification.expiryBodyMultiple", { count });

    await Notifications.scheduleNotificationAsync({
      identifier: EXPIRY_REMINDER_ID,
      content: {
        title: t("notification.expiryTitle"),
        body,
        data: { screen: "fridge", type: "expiry_reminder" },
        sound: true,
      },
      trigger: {
        type: "date",
        date: triggerDate,
      },
    });
  } catch (e) {
    console.error("scheduleExpiryReminder error:", e);
  }
}
