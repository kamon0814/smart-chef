/**
 * 保存レシピ API（アカウント紐づけ）
 */

import type { Recipe, RecipeDetail } from "@/types";
import { apiClient } from "./apiClient";

export async function getSavedRecipes(): Promise<Recipe[]> {
  const data = await apiClient.get<Recipe[]>("/api/recipes/saved");
  return Array.isArray(data) ? data : [];
}

export async function saveRecipe(recipe: RecipeDetail): Promise<Recipe> {
  const payload = {
    title: recipe.title,
    description: recipe.description,
    image: recipe.image,
    time:
      typeof recipe.time === "string"
        ? parseInt(recipe.time, 10) || 0
        : recipe.time,
    servings: recipe.servings ?? 2,
    difficulty: recipe.difficulty ?? "普通",
    ingredients: recipe.ingredients,
    steps: recipe.steps,
    tips: recipe.tips,
    category: recipe.category ?? "その他",
    tags: recipe.tags ?? [],
    aiGenerated: recipe.aiGenerated,
  };
  const data = await apiClient.post<Recipe>("/api/recipes/saved", payload);
  return data;
}

export async function unsaveRecipe(recipeId: string): Promise<void> {
  await apiClient.delete(`/api/recipes/saved/${recipeId}`);
}
