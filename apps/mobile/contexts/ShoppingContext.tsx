/**
 * Shopping Context
 * 買い物リストのグローバル状態管理（ログイン時はAPI、未ログイン時はローカル）
 */

import { useAuth } from "@/contexts/AuthContext";
import * as shoppingApi from "@/services/shoppingApi";
import * as storage from "@/services/storage";
import { ShoppingItem } from "@/types";
import { NetworkError, TimeoutError } from "@/utils/errors";
import { logger } from "@/utils/logger";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

// ============================================
// Types
// ============================================

interface ShoppingContextType {
  items: ShoppingItem[];
  loading: boolean;
  addItem: (item: Omit<ShoppingItem, "id">) => Promise<void>;
  toggleCheck: (id: number | string) => Promise<void>;
  removeItem: (id: number | string) => Promise<void>;
  updateItem: (
    id: number | string,
    updates: Partial<
      Pick<ShoppingItem, "name" | "quantity" | "category" | "checked">
    >
  ) => Promise<void>;
  clearChecked: () => Promise<void>;
  reload: () => Promise<void>;
}

const ShoppingContext = createContext<ShoppingContextType | undefined>(
  undefined
);

function isRecoverableNetworkError(error: unknown): boolean {
  if (error instanceof NetworkError || error instanceof TimeoutError) {
    return true;
  }

  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    return (
      message.includes("network") ||
      message.includes("timeout") ||
      message.includes("timed out")
    );
  }

  return false;
}

// ============================================
// Provider
// ============================================

export function ShoppingProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user } = useAuth();
  const storageScope = useMemo(
    () => (user?.id ? `user:${user.id}` : "guest"),
    [user?.id]
  );
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const pendingKeysRef = useRef<Set<string>>(new Set());

  const runOnce = useCallback(async (key: string, fn: () => Promise<void>) => {
    if (pendingKeysRef.current.has(key)) return;
    pendingKeysRef.current.add(key);
    try {
      await fn();
    } finally {
      pendingKeysRef.current.delete(key);
    }
  }, []);

  const loadItems = useCallback(async () => {
    try {
      setLoading(true);
      if (isAuthenticated) {
        const data = await shoppingApi.getShoppingItems();
        setItems(data);
      } else {
        const data = await storage.ShoppingStorage.getAll(storageScope);
        setItems(data);
      }
    } catch (error) {
      logger.warn("Failed to load shopping items:", error);
      if (isAuthenticated && isRecoverableNetworkError(error)) {
        try {
          const fallback = await storage.ShoppingStorage.getAll(storageScope);
          setItems(fallback);
        } catch (fallbackError) {
          logger.warn("Failed to load local shopping fallback:", fallbackError);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, storageScope]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const data = isAuthenticated
          ? await shoppingApi.getShoppingItems()
          : await storage.ShoppingStorage.getAll(storageScope);
        if (!cancelled) setItems(data);
      } catch (error) {
        if (!cancelled) {
          logger.warn("Failed to load shopping items:", error);
        }
        if (
          !cancelled &&
          isAuthenticated &&
          isRecoverableNetworkError(error)
        ) {
          try {
            const fallback = await storage.ShoppingStorage.getAll(storageScope);
            if (!cancelled) {
              setItems(fallback);
            }
          } catch (fallbackError) {
            if (!cancelled) {
              logger.warn(
                "Failed to load local shopping fallback:",
                fallbackError
              );
            }
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, storageScope]);

  const reload = useCallback(async () => {
    await loadItems();
  }, [loadItems]);

  const addItem = useCallback(
    async (item: Omit<ShoppingItem, "id">) => {
      const key = `add:${item.name}`;
      return runOnce(key, async () => {
        let optimisticId: string | null = null;
        try {
          if (isAuthenticated) {
            optimisticId = `temp-${Date.now()}`;
            const optimisticItem: ShoppingItem = {
              ...item,
              id: optimisticId,
              quantity: item.quantity ?? "1個",
              category: item.category ?? "その他",
              checked: item.checked ?? false,
            };
            setItems((prev) => [...prev, optimisticItem]);
            const created = await shoppingApi.createShoppingItem({
              name: item.name,
              quantity: item.quantity ?? "1個",
              category: item.category ?? "その他",
            });
            setItems((prev) =>
              prev.map((p) => (p.id === optimisticId ? created : p))
            );
          } else {
            const newItem: ShoppingItem = {
              ...item,
              id: Date.now(),
              quantity: item.quantity ?? "1個",
              category: item.category ?? "その他",
              checked: item.checked ?? false,
            };
            await storage.ShoppingStorage.add(newItem, storageScope);
            setItems((prev) => [...prev, newItem]);
          }
        } catch (error) {
          logger.warn("Failed to add shopping item:", error);

          // API 到達不能時は端末に一時保存する。復旧時の自動同期は未実装。
          if (isAuthenticated && isRecoverableNetworkError(error)) {
            const fallbackItem: ShoppingItem = {
              ...item,
              id: Date.now(),
              quantity: item.quantity ?? "1個",
              category: item.category ?? "その他",
              checked: item.checked ?? false,
            };

            await storage.ShoppingStorage.add(fallbackItem, storageScope);
            setItems((prev) => {
              if (!optimisticId) {
                return [...prev, fallbackItem];
              }
              return prev.map((p) => (p.id === optimisticId ? fallbackItem : p));
            });
            return;
          }

          if (isAuthenticated) {
            setItems((prev) =>
              prev.filter(
                (p) => p.name !== item.name || !String(p.id).startsWith("temp-")
              )
            );
          }
          throw error;
        }
      });
    },
    [isAuthenticated, runOnce, storageScope]
  );

  const toggleCheck = useCallback(
    async (id: number | string) => {
      const key = `toggle:${String(id)}`;
      return runOnce(key, async () => {
        try {
          if (isAuthenticated && typeof id === "string") {
            const updated = await shoppingApi.toggleShoppingItem(id);
            setItems((prev) =>
              prev.map((item) => (item.id === id ? updated : item))
            );
          } else {
            const numId = typeof id === "string" ? parseInt(id, 10) : id;
            await storage.ShoppingStorage.toggleCheck(numId, storageScope);
            setItems((prev) =>
              prev.map((item) =>
                item.id === id ? { ...item, checked: !item.checked } : item
              )
            );
          }
        } catch (error) {
          logger.warn("Failed to toggle check:", error);
          await loadItems();
        }
      });
    },
    [isAuthenticated, loadItems, runOnce, storageScope]
  );

  const removeItem = useCallback(
    async (id: number | string) => {
      const key = `remove:${String(id)}`;
      return runOnce(key, async () => {
        const previous = items.find((item) => item.id === id);
        setItems((prev) => prev.filter((item) => item.id !== id));
        try {
          if (isAuthenticated && typeof id === "string") {
            await shoppingApi.deleteShoppingItem(id);
          } else {
            const numId = typeof id === "string" ? parseInt(id, 10) : id;
            await storage.ShoppingStorage.remove(numId, storageScope);
          }
        } catch (error) {
          logger.warn("Failed to remove shopping item:", error);
          if (previous) {
            setItems((prev) => [...prev, previous]);
          }
          throw error;
        }
      });
    },
    [isAuthenticated, items, runOnce, storageScope]
  );

  const updateItem = useCallback(
    async (
      id: number | string,
      updates: Partial<
        Pick<ShoppingItem, "name" | "quantity" | "category" | "checked">
      >
    ) => {
      const key = `update:${String(id)}`;
      return runOnce(key, async () => {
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
            await storage.ShoppingStorage.update(numId, updatedItem, storageScope);
            setItems((prev) =>
              prev.map((item) => (item.id === id ? updatedItem : item))
            );
          }
        } catch (error) {
          logger.warn("Failed to update shopping item:", error);
          throw error;
        }
      });
    },
    [isAuthenticated, items, runOnce, storageScope]
  );

  const clearChecked = useCallback(async () => {
    const key = "clearChecked";
    return runOnce(key, async () => {
      try {
        if (isAuthenticated) {
          await shoppingApi.clearCheckedShoppingItems();
          setItems((prev) => prev.filter((item) => !item.checked));
        } else {
          await storage.ShoppingStorage.clearChecked(storageScope);
          setItems((prev) => prev.filter((item) => !item.checked));
        }
      } catch (error) {
        logger.warn("Failed to clear checked:", error);
        throw error;
      }
    });
  }, [isAuthenticated, runOnce, storageScope]);

  const value = useMemo<ShoppingContextType>(
    () => ({
      items,
      loading,
      addItem,
      toggleCheck,
      removeItem,
      updateItem,
      clearChecked,
      reload,
    }),
    [items, loading, addItem, toggleCheck, removeItem, updateItem, clearChecked, reload]
  );

  return (
    <ShoppingContext.Provider value={value}>
      {children}
    </ShoppingContext.Provider>
  );
}

// ============================================
// Hook
// ============================================

export function useShopping(): ShoppingContextType {
  const context = useContext(ShoppingContext);
  if (!context) {
    throw new Error("useShopping must be used within ShoppingProvider");
  }
  return context;
}
