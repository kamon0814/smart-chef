/**
 * Toast Component
 * オシャレな通知メッセージコンポーネント
 */

	import { MaterialCommunityIcons } from "@expo/vector-icons";
	import React, { useCallback, useEffect, useRef } from "react";
	import { Animated, Text, TouchableOpacity, View } from "react-native";

interface ToastProps {
  visible: boolean;
  message: string;
  type?: "success" | "error" | "info";
  duration?: number;
  onHide?: () => void;
  actions?: {
    label: string;
    onPress: () => void;
  }[];
  isPremium?: boolean;
  hideCloseButton?: boolean; // 「閉じる」ボタンを非表示にする
}

export default function Toast({
  visible,
  message,
  type = "success",
  duration = 3000,
  onHide,
  actions = [],
  isPremium = false,
  hideCloseButton = false,
}: ToastProps) {
  // undefined や非配列で .map が落ちないよう防御（デフォルト [] で確実に配列に）
  const safeActions: { label: string; onPress: () => void }[] = Array.isArray(
    actions
  )
    ? actions
    : [];
  const displayMessage =
    typeof message === "string" ? message : String(message ?? "");

  const translateY = useRef(new Animated.Value(100)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const onHideRef = useRef<ToastProps["onHide"]>(onHide);
  useEffect(() => {
    onHideRef.current = onHide;
  }, [onHide]);

  const hideToast = useCallback(() => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 100,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onHideRef.current?.();
    });
  }, [opacity, translateY]);

  useEffect(() => {
    if (!visible) return;

    // スライドアップアニメーション
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();

    // 自動で非表示（アクションがある場合はユーザー操作で閉じる）
    if (duration > 0 && safeActions.length === 0) {
      const timer = setTimeout(() => {
        hideToast();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [duration, hideToast, opacity, safeActions.length, translateY, visible]);

  if (!visible) return null;

  const getIcon = () => {
    const premiumColor = isPremium ? "#f59e0b" : undefined;
    switch (type) {
      case "success":
        return {
          name: "check-circle",
          color: premiumColor || "#2bee7c",
        };
      case "error":
        return { name: "alert-circle", color: "#ef4444" };
      case "info":
        return { name: "information", color: "#3b82f6" };
      default:
        return {
          name: "check-circle",
          color: premiumColor || "#2bee7c",
        };
    }
  };

  const icon = getIcon();

  return (
    <Animated.View
      style={{
        position: "absolute",
        bottom: 100,
        left: 16,
        right: 16,
        transform: [{ translateY }],
        opacity,
        zIndex: 9999,
      }}
    >
      <View
        className="rounded-2xl p-4 shadow-2xl border"
        style={{
          backgroundColor: isPremium ? "rgba(251,191,36,0.15)" : "#1a1a1a",
          borderColor: isPremium
            ? "rgba(251,191,36,0.4)"
            : "rgba(255,255,255,0.1)",
          borderWidth: isPremium ? 2 : 1,
          shadowColor: isPremium ? "#fbbf24" : undefined,
          shadowOffset: isPremium ? { width: 0, height: 4 } : undefined,
          shadowOpacity: isPremium ? 0.3 : undefined,
          shadowRadius: isPremium ? 12 : undefined,
          elevation: isPremium ? 10 : undefined,
        }}
      >
        <View className="flex-row items-center">
          <View
            className="w-10 h-10 rounded-full items-center justify-center mr-3"
            style={{
              backgroundColor: isPremium
                ? `${icon.color}30`
                : `${icon.color}20`,
            }}
          >
            <MaterialCommunityIcons
              name={icon.name as any}
              size={24}
              color={icon.color}
            />
          </View>
          <Text
            className={`text-base font-medium flex-1 ${
              isPremium ? "text-amber-200" : "text-white"
            }`}
          >
            {displayMessage}
          </Text>
        </View>

        {/* アクションボタン（safeActions が配列であることを確認してから .map） */}
        {Array.isArray(safeActions) && safeActions.length > 0 && (
          <View className="flex-row gap-2 mt-3 pt-3 border-t border-white/10">
            {safeActions.map((action, index) => (
              <TouchableOpacity
                key={index}
                onPress={() => {
                  action.onPress();
                  hideToast();
                }}
                className={`flex-1 py-2 rounded-lg ${
                  isPremium ? "" : "bg-primary"
                }`}
                style={
                  isPremium
                    ? {
                        backgroundColor: "rgba(251,191,36,0.25)",
                        borderWidth: 1,
                        borderColor: "rgba(251,191,36,0.5)",
                      }
                    : undefined
                }
              >
                <Text
                  className={`text-center font-bold ${
                    isPremium ? "text-amber-200" : "text-[#111814]"
                  }`}
                >
                  {action.label}
                </Text>
              </TouchableOpacity>
            ))}
            {!hideCloseButton && (
              <TouchableOpacity
                onPress={hideToast}
                className={`px-4 py-2 rounded-lg ${
                  isPremium ? "bg-white/10" : "bg-white/10"
                }`}
              >
                <Text
                  className={`text-center font-bold ${
                    isPremium ? "text-amber-200" : "text-white"
                  }`}
                >
                  閉じる
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    </Animated.View>
  );
}
