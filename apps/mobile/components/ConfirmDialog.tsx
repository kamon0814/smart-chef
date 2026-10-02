/**
 * Confirm Dialog Component
 * モダンな確認ダイアログ
 */

import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocale } from "@/hooks/useLocale";
import { t } from "@/i18n";
import React, { useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Animated,
  Modal,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  confirmColor?: "primary" | "danger";
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  visible,
  title,
  message,
  confirmText,
  cancelText,
  confirmColor = "primary",
  confirmDisabled = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useLocale();
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const resolvedConfirmText = confirmText ?? t("common.confirm");
  const resolvedCancelText = cancelText ?? t("common.cancel");

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 50,
          friction: 7,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(scaleAnim, {
          toValue: 0.9,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, opacityAnim, scaleAnim]);

  if (!visible) return null;

  const iconName = confirmColor === "danger" ? "alert-circle" : "help-circle";
  const iconColor = confirmColor === "danger" ? "#ef4444" : "#2bee7c";
  const confirmBgColor =
    confirmColor === "danger" ? "bg-red-500" : "bg-primary";

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      onRequestClose={onCancel}
    >
      <TouchableOpacity
        activeOpacity={1}
        onPress={onCancel}
        className="flex-1 bg-black/50 items-center justify-center p-6"
      >
        <Animated.View
          style={{
            transform: [{ scale: scaleAnim }],
            opacity: opacityAnim,
          }}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
          >
            <View className="bg-[#1a1a1a] rounded-3xl p-6 w-80 shadow-2xl border border-white/10">
              {/* アイコン */}
              <View className="items-center mb-4">
                <View
                  className="w-16 h-16 rounded-full items-center justify-center"
                  style={{ backgroundColor: `${iconColor}20` }}
                >
                  <MaterialCommunityIcons
                    name={iconName as any}
                    size={40}
                    color={iconColor}
                  />
                </View>
              </View>

              {/* タイトル */}
              <Text className="text-white text-xl font-bold text-center mb-3">
                {title}
              </Text>

              {/* メッセージ */}
              <Text className="text-gray-300 text-base text-center mb-6">
                {message}
              </Text>

              {/* ボタン */}
              <View className="gap-3">
                <TouchableOpacity
                  onPress={onConfirm}
                  disabled={confirmDisabled}
                  className={`py-3 rounded-xl ${confirmBgColor}`}
                  style={{ opacity: confirmDisabled ? 0.6 : 1 }}
                >
                  {confirmDisabled ? (
                    <ActivityIndicator size="small" color="#111814" />
                  ) : (
                    <Text className="text-gray-900 text-center font-bold text-base">
                      {resolvedConfirmText}
                    </Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={onCancel}
                  className="py-3 rounded-xl bg-white/10"
                >
                  <Text className="text-white text-center font-bold text-base">
                    {resolvedCancelText}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        </Animated.View>
      </TouchableOpacity>
    </Modal>
  );
}
