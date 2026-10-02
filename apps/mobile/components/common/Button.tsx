/**
 * スマシェフ - Button Component
 * 共通のボタンコンポーネント
 */

import { useColorScheme } from "@/hooks/use-color-scheme";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import {
  ActivityIndicator,
  Text,
  TouchableOpacity,
  TouchableOpacityProps,
} from "react-native";

interface ButtonProps extends TouchableOpacityProps {
  title: string;
  variant?: "primary" | "secondary" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  iconPosition?: "left" | "right";
  loading?: boolean;
  fullWidth?: boolean;
}

export function Button({
  title,
  variant = "primary",
  size = "md",
  icon,
  iconPosition = "left",
  loading = false,
  fullWidth = false,
  className = "",
  disabled,
  ...props
}: ButtonProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";

  const variantStyles = {
    primary: "bg-primary",
    secondary: isDark ? "bg-white/10" : "bg-gray-100",
    outline: isDark
      ? "border-2 border-white/20 bg-transparent"
      : "border-2 border-gray-300 bg-transparent",
    ghost: "bg-transparent",
  };

  const textStyles = {
    primary: "text-gray-900",
    secondary: isDark ? "text-white" : "text-gray-900",
    outline: isDark ? "text-white" : "text-gray-900",
    ghost: "text-primary",
  };

  const sizeStyles = {
    sm: "px-3 py-1.5",
    md: "px-5 py-2.5",
    lg: "px-6 py-3.5",
  };

  const textSizeStyles = {
    sm: "text-sm",
    md: "text-base",
    lg: "text-lg",
  };

  const iconSizeStyles = {
    sm: 16,
    md: 20,
    lg: 24,
  };

  const isDisabled = disabled || loading;

  return (
    <TouchableOpacity
      className={`flex-row items-center justify-center gap-2 rounded-lg ${
        variantStyles[variant]
      } ${sizeStyles[size]} ${fullWidth ? "w-full" : ""} ${
        isDisabled ? "opacity-50" : ""
      } ${className}`}
      disabled={isDisabled}
      {...props}
    >
      {loading ? (
        <ActivityIndicator
          color={textStyles[variant].includes("white") ? "#fff" : "#111814"}
        />
      ) : (
        <>
          {icon && iconPosition === "left" && (
            <MaterialCommunityIcons
              name={icon}
              size={iconSizeStyles[size]}
              color={textStyles[variant].includes("white") ? "#fff" : "#111814"}
            />
          )}
          <Text
            className={`font-bold ${textStyles[variant]} ${textSizeStyles[size]}`}
          >
            {title}
          </Text>
          {icon && iconPosition === "right" && (
            <MaterialCommunityIcons
              name={icon}
              size={iconSizeStyles[size]}
              color={textStyles[variant].includes("white") ? "#fff" : "#111814"}
            />
          )}
        </>
      )}
    </TouchableOpacity>
  );
}
