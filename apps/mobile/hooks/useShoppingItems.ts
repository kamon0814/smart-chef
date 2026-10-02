/**
 * 買い物リスト用フック（ログイン時はAPI、未ログイン時はローカル）
 */

import { useAuth } from "@/contexts/AuthContext";
import * as shoppingApi from "@/services/shoppingApi";
import * as storage from "@/services/storage";
import { ShoppingItem } from "@/types";
import { useCallback, useEffect, useState } from "react";

export function useShoppingItems() {
  const { isAuthenticated } = useAuth();
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadItems = useCallback(async () => {
    try {
      setLoading(true);
      if (isAuthenticated) {
        const data = await shoppingApi.getShoppingItems();
        setItems(data);
      } else {
        const data = await storage.ShoppingStorage.getAll();
        setItems(data);
      }
    } catch (error) {
      console.error("Failed to load shopping items:", error);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const addItem = async (item: Omit<ShoppingItem, "id">) => {
    try {
      if (isAuthenticated) {
        const created = await shoppingApi.createShoppingItem({
          name: item.name,
          quantity: item.quantity ?? "1個",
          category: item.category ?? "その他",
        });
        setItems((prev) => [...prev, created]);
      } else {
        const newItem: ShoppingItem = {
          ...item,
          id: Date.now(),
          quantity: item.quantity ?? "1個",
          category: item.category ?? "その他",
          checked: item.checked ?? false,
        };
        await storage.ShoppingStorage.add(newItem);
        setItems((prev) => [...prev, newItem]);
      }
    } catch (error) {
      console.error("Failed to add shopping item:", error);
      throw error;
    }
  };

  const toggleCheck = async (id: number | string) => {
    try {
      if (isAuthenticated && typeof id === "string") {
        const updated = await shoppingApi.toggleShoppingItem(id);
        setItems((prev) =>
          prev.map((item) => (item.id === id ? updated : item))
        );
      } else {
        const numId = typeof id === "string" ? parseInt(id, 10) : id;
        await storage.ShoppingStorage.toggleCheck(numId);
        setItems((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, checked: !item.checked } : item
          )
        );
      }
    } catch (error) {
      console.error("Failed to toggle check:", error);
      await loadItems();
    }
  };

  const removeItem = async (id: number | string) => {
    try {
      if (isAuthenticated && typeof id === "string") {
        await shoppingApi.deleteShoppingItem(id);
        setItems((prev) => prev.filter((item) => item.id !== id));
      } else {
        const numId = typeof id === "string" ? parseInt(id, 10) : id;
        await storage.ShoppingStorage.remove(numId);
        setItems((prev) => prev.filter((item) => item.id !== id));
      }
    } catch (error) {
      console.error("Failed to remove shopping item:", error);
      throw error;
    }
  };

  const updateItem = async (
    id: number | string,
    updates: Partial<
      Pick<ShoppingItem, "name" | "quantity" | "category" | "checked">
    >
  ) => {
    try {
      if (isAuthenticated && typeof id === "string") {
        const updated = await shoppingApi.updateShoppingItem(id, updates);
        setItems((prev) =>
          prev.map((item) => (item.id === id ? updated : item))
        );
      } else {
        const numId = typeof id === "string" ? parseInt(id, 10) : id;
        const current = items.find((i) => i.id === id);
        if (!current) return;
        const updatedItem = { ...current, ...updates };
        await storage.ShoppingStorage.update(numId, updatedItem);
        setItems((prev) =>
          prev.map((item) => (item.id === id ? updatedItem : item))
        );
      }
    } catch (error) {
      console.error("Failed to update shopping item:", error);
      throw error;
    }
  };

  const clearChecked = async () => {
    try {
      if (isAuthenticated) {
        await shoppingApi.clearCheckedShoppingItems();
        setItems((prev) => prev.filter((item) => !item.checked));
      } else {
        await storage.ShoppingStorage.clearChecked();
        setItems((prev) => prev.filter((item) => !item.checked));
      }
    } catch (error) {
      console.error("Failed to clear checked:", error);
      throw error;
    }
  };

  return {
    items,
    loading,
    addItem,
    toggleCheck,
    removeItem,
    updateItem,
    clearChecked,
    reload: loadItems,
  };
}
