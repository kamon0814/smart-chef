/**
 * スマシェフ - FridgeItemCard Component
 * 冷蔵庫アイテムカード
 */

import { useColorScheme } from "@/hooks/use-color-scheme";
import { FridgeItem } from "@/types";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { Image, Text, TouchableOpacity, View } from "react-native";

interface FridgeItemCardProps {
  item: FridgeItem;
  variant?: "urgent" | "normal";
  onPress?: () => void;
}

export function FridgeItemCard({
  item,
  variant = "normal",
  onPress,
}: FridgeItemCardProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";

  const isUrgent = variant === "urgent";

  return (
    <TouchableOpacity
      onPress={onPress}
      className={`flex-row items-center gap-4 p-3 rounded-xl mb-3 ${
        isUrgent
          ? isDark
            ? "bg-red-950/20 border border-red-900/30"
            : "bg-red-50 border border-red-100"
          : isDark
          ? "bg-white/5 border border-white/10"
          : "bg-white border border-gray-100"
      }`}
    >
      <Image source={{ uri: item.image }} className="w-14 h-14 rounded-lg" />
      <View className="flex-1">
        <View className="flex-row items-center gap-1">
          <Text
            className={`text-base font-bold ${
              isDark ? "text-white" : "text-gray-900"
            }`}
          >
            {item.name}
          </Text>
          {item.aiRecommended && (
            <MaterialCommunityIcons
              name="star-four-points"
              size={14}
              color="#2bee7c"
            />
          )}
        </View>
        <View className="flex-row items-center gap-1 mt-1">
          <MaterialCommunityIcons
            name="clock-outline"
            size={12}
            color={isUrgent ? "#dc2626" : isDark ? "#9ca3af" : "#6b7280"}
          />
          <Text
            className={`text-xs font-bold ${
              isUrgent
                ? isDark
                  ? "text-red-400"
                  : "text-red-600"
                : isDark
                ? "text-gray-400"
                : "text-gray-500"
            }`}
          >
            {item.expiry}
          </Text>
        </View>
      </View>
      <View className="items-end gap-2">
        <Text
          className={`text-sm font-bold ${
            isDark ? "text-white" : "text-gray-900"
          }`}
        >
          {item.quantity}
        </Text>
        <View
          className={`w-16 h-1.5 rounded-full ${
            isDark ? "bg-gray-700" : "bg-gray-200"
          }`}
        >
          <View
            className={`h-full rounded-full ${
              isUrgent
                ? "bg-red-500"
                : item.freshness > 50
                ? "bg-primary"
                : "bg-yellow-400"
            }`}
            style={{ width: `${item.freshness}%` }}
          />
        </View>
      </View>
    </TouchableOpacity>
  );
}
