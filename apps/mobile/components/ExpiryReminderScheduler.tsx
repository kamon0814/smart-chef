/**
 * ExpiryReminderScheduler
 * 賞味期限リマインダーをスケジュールするコンポーネント
 * 冷蔵庫データ・設定変更時に通知を再スケジュール（ユーザーごとの設定を使用）
 */

import { useAuth } from "@/contexts/AuthContext";
import { useFridge } from "@/contexts/FridgeContext";
import * as notificationService from "@/services/notificationService";
import { getExpiryReminderSettings } from "@/services/notificationSettingsService";
import { useCallback, useEffect } from "react";

export function ExpiryReminderScheduler() {
  const { user } = useAuth();
  const { items } = useFridge();
  const userId = user?.id ?? null;

  const schedule = useCallback(async () => {
    const settings = await getExpiryReminderSettings(userId);
    await notificationService.scheduleExpiryReminder(items, settings);
  }, [items, userId]);

  useEffect(() => {
    schedule();
  }, [schedule]);

  return null;
}
