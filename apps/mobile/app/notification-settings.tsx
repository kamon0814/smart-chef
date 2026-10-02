/**
 * 通知設定画面
 * 賞味期限リマインダーの設定
 */

import { useAuth } from "@/contexts/AuthContext";
import { useFridge } from "@/contexts/FridgeContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLocale } from "@/hooks/useLocale";
import { t } from "@/i18n";
import * as notificationService from "@/services/notificationService";
import {
  getExpiryReminderSettings,
  setExpiryReminderSettings,
  type DaysBeforeExpiry,
  type ExpiryReminderSettings,
} from "@/services/notificationSettingsService";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// DAYS_OPTIONS はコンポーネント内で動的に生成

export default function NotificationSettingsScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const insets = useSafeAreaInsets();
  useLocale();
  const { user } = useAuth();
  const { items } = useFridge();
  const userId = user?.id ?? null;

  const DAYS_OPTIONS: { value: DaysBeforeExpiry; label: string }[] = [
    { value: 1, label: t("notification.daysOption1") },
    { value: 2, label: t("notification.daysOption2") },
    { value: 3, label: t("notification.daysOption3") },
  ];

  const [settings, setSettings] = useState<ExpiryReminderSettings>({
    enabled: false,
    hour: 9,
    minute: 0,
    daysBeforeExpiry: 2,
  });
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadSettings = useCallback(async () => {
    const s = await getExpiryReminderSettings(userId);
    setSettings(s);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const saveAndReschedule = useCallback(
    async (next: ExpiryReminderSettings) => {
      setSettings(next);
      await setExpiryReminderSettings(userId, next);
      const hasPermission =
        await notificationService.requestNotificationPermissions();
      if (!hasPermission && next.enabled) {
        Alert.alert(
          t("notification.notificationDisabled"),
          t("notification.notificationDisabledDesc")
        );
        return;
      }
      await notificationService.scheduleExpiryReminder(items, next);
    },
    [items, userId]
  );

  const handleToggleEnabled = async (value: boolean) => {
    if (value) {
      const granted =
        await notificationService.requestNotificationPermissions();
      if (!granted) {
        Alert.alert(
          t("notification.permissionRequired"),
          t("notification.permissionRequiredDesc"),
          [{ text: t("common.ok") }]
        );
        return;
      }
    }
    await saveAndReschedule({ ...settings, enabled: value });
  };

  const handleTimeChange = async (_event: unknown, date?: Date) => {
    setShowTimePicker(Platform.OS === "ios");
    if (date) {
      const next = {
        ...settings,
        hour: date.getHours(),
        minute: date.getMinutes(),
      };
      await saveAndReschedule(next);
    }
  };

  const handleDaysChange = async (value: DaysBeforeExpiry) => {
    await saveAndReschedule({ ...settings, daysBeforeExpiry: value });
  };

  const timeDate = new Date();
  timeDate.setHours(settings.hour, settings.minute, 0, 0);

  return (
    <View
      className={`flex-1 ${
        isDark ? "bg-background-dark" : "bg-background-light"
      }`}
    >
      <View
        className={`flex-row items-center px-4 border-b ${
          isDark
            ? "bg-background-dark border-white/10"
            : "bg-white border-gray-200"
        }`}
        style={{ paddingTop: insets.top + 8, paddingBottom: 12 }}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          className="p-2 -ml-2"
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={24}
            color={isDark ? "white" : "#111814"}
          />
        </TouchableOpacity>
        <Text
          className={`flex-1 text-center text-xl font-bold ${
            isDark ? "text-white" : "text-gray-900"
          }`}
        >
          {t("notification.title")}
        </Text>
        <View className="w-10" />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 24,
          paddingBottom: insets.bottom + 32,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* 賞味期限リマインダー */}
        <View
          className={`rounded-2xl overflow-hidden ${
            isDark
              ? "bg-white/5 border border-white/10"
              : "bg-white border border-gray-100"
          }`}
        >
          <View
            className={`flex-row items-center justify-between p-4 ${
              isDark ? "border-b border-white/10" : "border-b border-gray-100"
            }`}
          >
            <View className="flex-row items-center gap-3">
              <MaterialCommunityIcons
                name="calendar-clock"
                size={22}
                color="#2bee7c"
              />
              <Text
                className={`text-base font-bold ${
                  isDark ? "text-white" : "text-gray-900"
                }`}
              >
                {t("notification.expiryReminder")}
              </Text>
            </View>
            <Switch
              value={settings.enabled}
              onValueChange={handleToggleEnabled}
              disabled={loading}
              trackColor={{
                false: isDark ? "#4b5563" : "#d1d5db",
                true: "#2bee7c",
              }}
              thumbColor="white"
            />
          </View>

          {settings.enabled && (
            <>
              {/* 通知する時間 */}
              <TouchableOpacity
                onPress={() => setShowTimePicker(true)}
                className={`flex-row items-center justify-between p-4 ${
                  isDark
                    ? "border-b border-white/10 bg-white/5"
                    : "border-b border-gray-100 bg-gray-50"
                }`}
              >
                <Text
                  className={`text-base ${
                    isDark ? "text-gray-300" : "text-gray-700"
                  }`}
                >
                  {t("notification.reminderTime")}
                </Text>
                <View
                  className={`px-4 py-2 rounded-lg border ${
                    isDark
                      ? "bg-white/15 border-white/20"
                      : "bg-white border-gray-200 shadow-sm"
                  }`}
                >
                  <Text
                    className={`text-lg font-bold ${
                      isDark ? "text-white" : "text-gray-900"
                    }`}
                  >
                    {String(settings.hour).padStart(2, "0")}:
                    {String(settings.minute).padStart(2, "0")}
                  </Text>
                </View>
              </TouchableOpacity>

              {showTimePicker && (
                <View
                  className={`mx-4 mb-4 rounded-xl border ${
                    isDark
                      ? "bg-gray-800 border-white/20"
                      : "bg-white border-gray-300 shadow-lg"
                  }`}
                  style={{ overflow: "hidden" }}
                >
                  <View className="p-4" style={{ overflow: "hidden" }}>
                    <DateTimePicker
                      value={timeDate}
                      mode="time"
                      display={Platform.OS === "ios" ? "spinner" : "default"}
                      onChange={handleTimeChange}
                      textColor={isDark ? "#ffffff" : "#111827"}
                      style={
                        Platform.OS === "ios"
                          ? {
                              backgroundColor: isDark ? "#1f2937" : "#ffffff",
                              height: 200,
                              width: "100%",
                              alignSelf: "stretch",
                            }
                          : { width: "100%" }
                      }
                      themeVariant={isDark ? "dark" : "light"}
                    />
                  </View>
                  {Platform.OS === "ios" && (
                    <View
                      className={`border-t ${
                        isDark ? "border-white/10" : "border-gray-200"
                      }`}
                    >
                      <TouchableOpacity
                        onPress={() => setShowTimePicker(false)}
                        className="py-3 items-center"
                      >
                        <Text
                          className={`text-base font-semibold ${
                            isDark ? "text-green-400" : "text-green-600"
                          }`}
                        >
                          {t("notification.close")}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}

              {/* 何日以内に通知 */}
              <View
                className={`p-4 ${
                  isDark
                    ? "border-b border-white/10"
                    : "border-b border-gray-100"
                }`}
              >
                <Text
                  className={`text-base mb-3 ${
                    isDark ? "text-gray-300" : "text-gray-700"
                  }`}
                >
                  {t("notification.daysBefore")}
                </Text>
                <View className="flex-row gap-2">
                  {DAYS_OPTIONS.map((opt) => (
                    <TouchableOpacity
                      key={opt.value}
                      onPress={() => handleDaysChange(opt.value)}
                      className={`flex-1 py-2.5 rounded-xl items-center ${
                        settings.daysBeforeExpiry === opt.value
                          ? "bg-primary"
                          : isDark
                          ? "bg-white/10"
                          : "bg-gray-100"
                      }`}
                    >
                      <Text
                        className={`text-sm font-bold ${
                          settings.daysBeforeExpiry === opt.value
                            ? "text-gray-900"
                            : isDark
                            ? "text-gray-300"
                            : "text-gray-700"
                        }`}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </>
          )}
        </View>

        <Text
          className={`text-sm mt-4 px-1 ${
            isDark ? "text-gray-500" : "text-gray-500"
          }`}
        >
          {t("notification.scheduleInfo")}
        </Text>
      </ScrollView>
    </View>
  );
}
