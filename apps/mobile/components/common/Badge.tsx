/**
 * スマシェフ - Badge Component
 * バッジコンポーネント
 */

import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { Text, View, ViewProps } from "react-native";

interface BadgeProps extends ViewProps {
  label: string;
  variant?: "primary" | "warning" | "danger" | "success";
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  size?: "sm" | "md" | "lg";
}

export function Badge({
  label,
  variant = "primary",
  icon,
  size = "md",
  className = "",
  ...props
}: BadgeProps) {
  const variantStyles = {
    primary: "bg-primary",
    warning: "bg-yellow-400",
    danger: "bg-red-500",
    success: "bg-green-500",
  };

  const textStyles = {
    primary: "text-gray-900",
    warning: "text-gray-900",
    danger: "text-white",
    success: "text-white",
  };

  const sizeStyles = {
    sm: "px-2 py-0.5",
    md: "px-3 py-1",
    lg: "px-4 py-1.5",
  };

  const textSizeStyles = {
    sm: "text-xs",
    md: "text-sm",
    lg: "text-base",
  };

  const iconSizeStyles = {
    sm: 12,
    md: 14,
    lg: 16,
  };

  return (
    <View
      className={`flex-row items-center gap-1.5 rounded-full ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
      {...props}
    >
      {icon && (
        <MaterialCommunityIcons
          name={icon}
          size={iconSizeStyles[size]}
          color={textStyles[variant].includes("white") ? "#fff" : "#111814"}
        />
      )}
      <Text
        className={`font-bold ${textStyles[variant]} ${textSizeStyles[size]}`}
      >
        {label}
      </Text>
    </View>
  );
}
