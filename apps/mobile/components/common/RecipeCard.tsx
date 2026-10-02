/**
 * スマシェフ - RecipeCard Component
 * レシピカード
 */

import { useColorScheme } from "@/hooks/use-color-scheme";
import { Recipe } from "@/types";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { Image, Text, TouchableOpacity, View } from "react-native";
import { Badge } from "./Badge";

interface RecipeCardProps {
  recipe: Recipe;
  onPress?: () => void;
}

export function RecipeCard({ recipe, onPress }: RecipeCardProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";

  return (
    <TouchableOpacity
      onPress={onPress}
      className={`rounded-xl overflow-hidden shadow-lg mb-6 ${
        isDark ? "bg-white/5" : "bg-white"
      }`}
    >
      <View className="relative">
        <Image
          source={{ uri: recipe.image }}
          className="w-full aspect-video"
          resizeMode="cover"
        />
        <View className="absolute top-3 left-3">
          <Badge
            label={`${recipe.matchingIngredients}個の材料が一致`}
            variant="primary"
            icon="check-circle"
            size="sm"
          />
        </View>
      </View>
      <View className="p-4">
        <Text
          className={`text-xl font-bold mb-2 ${
            isDark ? "text-white" : "text-gray-900"
          }`}
        >
          {recipe.title}
        </Text>
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-1.5">
            <MaterialCommunityIcons
              name="clock-outline"
              size={16}
              color={isDark ? "#9ca3af" : "#6b7280"}
            />
            <Text
              className={`text-sm font-medium ${
                isDark ? "text-gray-400" : "text-gray-600"
              }`}
            >
              {recipe.time}
            </Text>
          </View>
          <View className="bg-primary rounded-lg px-5 py-2">
            <Text className="text-gray-900 text-sm font-bold">
              レシピを見る
            </Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}
