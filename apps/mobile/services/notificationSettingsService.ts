/**
 * Notification Settings Service
 * 賞味期限リマインダー設定の永続化（ユーザーごとに個別保持）
 */

import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY_PREFIX = "@smart_chef:expiry_reminder_settings";

function getStorageKey(userId: string | null): string {
  const id = userId ?? "guest";
  return `${STORAGE_KEY_PREFIX}:${id}`;
}

export type DaysBeforeExpiry = 1 | 2 | 3;

export interface ExpiryReminderSettings {
  enabled: boolean;
  hour: number;
  minute: number;
  daysBeforeExpiry: DaysBeforeExpiry;
}

const DEFAULT_SETTINGS: ExpiryReminderSettings = {
  enabled: false,
  hour: 9,
  minute: 0,
  daysBeforeExpiry: 2,
};

/**
 * 賞味期限リマインダー設定を取得
 * @param userId ログインユーザーID。未ログインは null（"guest" として保存）
 */
export async function getExpiryReminderSettings(
  userId: string | null
): Promise<ExpiryReminderSettings> {
  try {
    const key = getStorageKey(userId);
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    const hour = Number(parsed.hour);
    const minute = Number(parsed.minute);
    return {
      enabled: Boolean(parsed.enabled),
      hour: Number.isFinite(hour) ? hour : 9,
      minute: Number.isFinite(minute) ? minute : 0,
      daysBeforeExpiry: [1, 2, 3].includes(Number(parsed.daysBeforeExpiry))
        ? (parsed.daysBeforeExpiry as DaysBeforeExpiry)
        : 2,
    };
  } catch (e) {
    console.error("getExpiryReminderSettings error:", e);
    return DEFAULT_SETTINGS;
  }
}

/**
 * 賞味期限リマインダー設定を保存
 * @param userId ログインユーザーID。未ログインは null
 */
export async function setExpiryReminderSettings(
  userId: string | null,
  settings: Partial<ExpiryReminderSettings>
): Promise<void> {
  const key = getStorageKey(userId);
  const current = await getExpiryReminderSettings(userId);
  const next = { ...current, ...settings };
  await AsyncStorage.setItem(key, JSON.stringify(next));
}
