/**
 * Storage Service
 * AsyncStorageを使用したデータ永続化サービス
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { FridgeItem, Recipe, ShoppingItem } from "../types";

// ============================================
// ストレージキー
// ============================================

const STORAGE_KEYS = {
  FRIDGE_ITEMS: "@smart_chef:fridge_items",
  SHOPPING_LIST: "@smart_chef:shopping_list",
  FAVORITE_RECIPES: "@smart_chef:favorite_recipes",
  RECIPES: "@smart_chef:recipes",
} as const;

// ============================================
// スコープ付きストレージ
// ============================================
//
// 複数アカウントを同一端末で切り替えた際に、ローカル保存データが混ざらないよう
// "guest" / "user:<id>" のようなスコープ単位でキーを分離する。
//
// 旧実装の非スコープキーは "guest" のみ安全に移行する（ログインユーザに紐付けると
// アカウント間での誤マイグレーション＝情報漏洩につながるため）。
const DEFAULT_STORAGE_SCOPE = "guest";

function normalizeScope(scope?: string): string {
  const s = typeof scope === "string" ? scope.trim() : "";
  return s ? s : DEFAULT_STORAGE_SCOPE;
}

function scopedKey(baseKey: string, scope?: string): string {
  return `${baseKey}:${normalizeScope(scope)}`;
}

// ============================================
// 冷蔵庫データ
// ============================================

export const FridgeStorage = {
  async getAll(scope?: string): Promise<FridgeItem[]> {
    try {
      const key = scopedKey(STORAGE_KEYS.FRIDGE_ITEMS, scope);
      const data = await AsyncStorage.getItem(key);
      if (data) return JSON.parse(data);

      // Legacy -> guest only migration
      if (normalizeScope(scope) === DEFAULT_STORAGE_SCOPE) {
        const legacy = await AsyncStorage.getItem(STORAGE_KEYS.FRIDGE_ITEMS);
        if (legacy) {
          await AsyncStorage.setItem(key, legacy);
          await AsyncStorage.removeItem(STORAGE_KEYS.FRIDGE_ITEMS);
          return JSON.parse(legacy);
        }
      }

      return [];
    } catch (error) {
      console.error("Failed to load fridge items:", error);
      return [];
    }
  },

  async set(items: FridgeItem[], scope?: string): Promise<void> {
    try {
      await AsyncStorage.setItem(
        scopedKey(STORAGE_KEYS.FRIDGE_ITEMS, scope),
        JSON.stringify(items)
      );
    } catch (error) {
      console.error("Failed to save fridge items:", error);
      throw error;
    }
  },

  async add(item: FridgeItem, scope?: string): Promise<void> {
    try {
      const items = await this.getAll(scope);
      items.push(item);
      await this.set(items, scope);
    } catch (error) {
      console.error("Failed to add fridge item:", error);
      throw error;
    }
  },

  async addMultiple(newItems: FridgeItem[], scope?: string): Promise<void> {
    try {
      const items = await this.getAll(scope);
      items.push(...newItems);
      await this.set(items, scope);
    } catch (error) {
      console.error("Failed to add multiple fridge items:", error);
      throw error;
    }
  },

  async update(
    id: number,
    updatedItem: FridgeItem,
    scope?: string
  ): Promise<void> {
    try {
      const items = await this.getAll(scope);
      const idStr = String(id);
      const index = items.findIndex((item) => String(item.id) === idStr);
      if (index !== -1) {
        items[index] = updatedItem;
        await this.set(items, scope);
      }
    } catch (error) {
      console.error("Failed to update fridge item:", error);
      throw error;
    }
  },

  async remove(id: number, scope?: string): Promise<void> {
    try {
      const items = await this.getAll(scope);
      const filtered = items.filter((item) => item.id !== id);
      await this.set(filtered, scope);
    } catch (error) {
      console.error("Failed to remove fridge item:", error);
      throw error;
    }
  },

  async clear(scope?: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(scopedKey(STORAGE_KEYS.FRIDGE_ITEMS, scope));

      // Clean legacy key too (only matters for guest)
      if (normalizeScope(scope) === DEFAULT_STORAGE_SCOPE) {
        await AsyncStorage.removeItem(STORAGE_KEYS.FRIDGE_ITEMS);
      }
    } catch (error) {
      console.error("Failed to clear fridge items:", error);
      throw error;
    }
  },

  async getById(id: number, scope?: string): Promise<FridgeItem | null> {
    try {
      const items = await this.getAll(scope);
      return items.find((item) => item.id === id) || null;
    } catch (error) {
      console.error("Failed to get fridge item:", error);
      return null;
    }
  },
};

// ============================================
// お買い物リストデータ
// ============================================

export const ShoppingStorage = {
  async getAll(scope?: string): Promise<ShoppingItem[]> {
    try {
      const key = scopedKey(STORAGE_KEYS.SHOPPING_LIST, scope);
      const data = await AsyncStorage.getItem(key);
      if (data) return JSON.parse(data);

      // Legacy -> guest only migration
      if (normalizeScope(scope) === DEFAULT_STORAGE_SCOPE) {
        const legacy = await AsyncStorage.getItem(STORAGE_KEYS.SHOPPING_LIST);
        if (legacy) {
          await AsyncStorage.setItem(key, legacy);
          await AsyncStorage.removeItem(STORAGE_KEYS.SHOPPING_LIST);
          return JSON.parse(legacy);
        }
      }

      return [];
    } catch (error) {
      console.error("Failed to load shopping list:", error);
      return [];
    }
  },

  async set(items: ShoppingItem[], scope?: string): Promise<void> {
    try {
      await AsyncStorage.setItem(
        scopedKey(STORAGE_KEYS.SHOPPING_LIST, scope),
        JSON.stringify(items)
      );
    } catch (error) {
      console.error("Failed to save shopping list:", error);
      throw error;
    }
  },

  async add(item: ShoppingItem, scope?: string): Promise<void> {
    try {
      const items = await this.getAll(scope);
      items.push(item);
      await this.set(items, scope);
    } catch (error) {
      console.error("Failed to add shopping item:", error);
      throw error;
    }
  },

  async toggleCheck(id: number, scope?: string): Promise<void> {
    try {
      const items = await this.getAll(scope);
      const item = items.find((i) => i.id === id);
      if (item) {
        item.checked = !item.checked;
        await this.set(items, scope);
      }
    } catch (error) {
      console.error("Failed to toggle shopping item:", error);
      throw error;
    }
  },

  async update(
    id: number,
    updatedItem: ShoppingItem,
    scope?: string
  ): Promise<void> {
    try {
      const items = await this.getAll(scope);
      const index = items.findIndex((item) => item.id === id);
      if (index !== -1) {
        items[index] = updatedItem;
        await this.set(items, scope);
      }
    } catch (error) {
      console.error("Failed to update shopping item:", error);
      throw error;
    }
  },

  async remove(id: number, scope?: string): Promise<void> {
    try {
      const items = await this.getAll(scope);
      const filtered = items.filter((item) => item.id !== id);
      await this.set(filtered, scope);
    } catch (error) {
      console.error("Failed to remove shopping item:", error);
      throw error;
    }
  },

  async clearChecked(scope?: string): Promise<void> {
    try {
      const items = await this.getAll(scope);
      const unchecked = items.filter((item) => !item.checked);
      await this.set(unchecked, scope);
    } catch (error) {
      console.error("Failed to clear checked items:", error);
      throw error;
    }
  },
};

// ============================================
// レシピデータ
// ============================================

export const RecipeStorage = {
  async getAll(): Promise<Recipe[]> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.RECIPES);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error("Failed to load recipes:", error);
      return [];
    }
  },

  async set(recipes: Recipe[]): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.RECIPES, JSON.stringify(recipes));
    } catch (error) {
      console.error("Failed to save recipes:", error);
      throw error;
    }
  },

  async add(recipe: Recipe): Promise<void> {
    try {
      const recipes = await this.getAll();
      // IDを生成（既存の最大ID + 1）
      const maxId =
        recipes.length > 0
          ? Math.max(...recipes.map((r) => Number(r.id) || 0))
          : 0;
      recipe.id = String(maxId + 1);
      recipes.unshift(recipe); // 新しいレシピを先頭に追加
      await this.set(recipes);
    } catch (error) {
      console.error("Failed to add recipe:", error);
      throw error;
    }
  },

  async getById(id: string): Promise<Recipe | null> {
    try {
      const recipes = await this.getAll();
      return recipes.find((r) => String(r.id) === String(id)) || null;
    } catch (error) {
      console.error("Failed to get recipe:", error);
      return null;
    }
  },

  async update(id: string, updates: Partial<Recipe>): Promise<void> {
    try {
      const recipes = await this.getAll();
      const index = recipes.findIndex((r) => String(r.id) === String(id));
      if (index !== -1) {
        recipes[index] = { ...recipes[index], ...updates };
        await this.set(recipes);
      }
    } catch (error) {
      console.error("Failed to update recipe:", error);
      throw error;
    }
  },

  async remove(id: string): Promise<void> {
    try {
      const recipes = await this.getAll();
      const filtered = recipes.filter((r) => String(r.id) !== String(id));
      await this.set(filtered);
    } catch (error) {
      console.error("Failed to remove recipe:", error);
      throw error;
    }
  },
};

// ============================================
// お気に入りレシピデータ
// ============================================

export const FavoriteRecipeStorage = {
  async getAll(): Promise<number[]> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.FAVORITE_RECIPES);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error("Failed to load favorite recipes:", error);
      return [];
    }
  },

  async add(recipeId: number): Promise<void> {
    try {
      const favorites = await this.getAll();
      if (!favorites.includes(recipeId)) {
        favorites.push(recipeId);
        await AsyncStorage.setItem(
          STORAGE_KEYS.FAVORITE_RECIPES,
          JSON.stringify(favorites)
        );
      }
    } catch (error) {
      console.error("Failed to add favorite recipe:", error);
      throw error;
    }
  },

  async remove(recipeId: number): Promise<void> {
    try {
      const favorites = await this.getAll();
      const filtered = favorites.filter((id) => id !== recipeId);
      await AsyncStorage.setItem(
        STORAGE_KEYS.FAVORITE_RECIPES,
        JSON.stringify(filtered)
      );
    } catch (error) {
      console.error("Failed to remove favorite recipe:", error);
      throw error;
    }
  },

  async isFavorite(recipeId: number): Promise<boolean> {
    try {
      const favorites = await this.getAll();
      return favorites.includes(recipeId);
    } catch (error) {
      console.error("Failed to check favorite recipe:", error);
      return false;
    }
  },
};
