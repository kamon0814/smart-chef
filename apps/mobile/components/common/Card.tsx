/**
 * スマシェフ - Card Component
 * 共通のカードコンポーネント
 */

import { useColorScheme } from "@/hooks/use-color-scheme";
import React from "react";
import { View, ViewProps } from "react-native";

interface CardProps extends ViewProps {
  variant?: "default" | "elevated" | "outlined";
  children: React.ReactNode;
}

export function Card({
  variant = "default",
  children,
  className = "",
  ...props
}: CardProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";

  const baseStyles = "rounded-xl";
  const variantStyles = {
    default: isDark
      ? "bg-white/5 border border-white/10"
      : "bg-white border border-gray-100",
    elevated: isDark ? "bg-white/5 shadow-lg" : "bg-white shadow-lg",
    outlined: isDark ? "border-2 border-white/20" : "border-2 border-gray-200",
  };

  return (
    <View
      className={`${baseStyles} ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {children}
    </View>
  );
}
