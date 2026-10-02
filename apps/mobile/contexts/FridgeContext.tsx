/**
 * Fridge Context
 * 冷蔵庫アイテムのグローバル状態管理（ログイン時はAPI、未ログイン時はローカル）
 */

import { useAuth } from "@/contexts/AuthContext";
import * as fridgeApi from "@/services/fridgeApi";
import * as storage from "@/services/storage";
import { syncExpiringItems } from "@/services/widgetDataService";
import { FridgeItem } from "@/types";
import { NetworkError, TimeoutError } from "@/utils/errors";
import { logger } from "@/utils/logger";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

// ============================================
// Types
// ============================================

interface FridgeContextType {
  items: FridgeItem[];
  loading: boolean;
  addItem: (item: Omit<FridgeItem, "id">) => Promise<void>;
  updateItem: (
    id: number | string,
    updates: Partial<FridgeItem>
  ) => Promise<void>;
  removeItem: (id: number | string) => Promise<void>;
  reload: () => Promise<void>;
  getItemById: (id: number | string) => FridgeItem | undefined;
}

const FridgeContext = createContext<FridgeContextType | undefined>(undefined);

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

export function FridgeProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user } = useAuth();
  const storageScope = useMemo(
    () => (user?.id ? `user:${user.id}` : "guest"),
    [user?.id]
  );
  const [items, setItems] = useState<FridgeItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadItems = useCallback(async () => {
    try {
      setLoading(true);
      if (isAuthenticated) {
        const data = await fridgeApi.getFridgeItems();
        setItems(data);
        try {
          await syncExpiringItems(data);
        } catch {
          // ignore
        }
      } else {
        const data = await storage.FridgeStorage.getAll(storageScope);
        setItems(data);
        try {
          await syncExpiringItems(data);
        } catch {
          // ignore
        }
      }
    } catch (error) {
      logger.warn("Failed to load fridge items:", error);
      if (isAuthenticated && isRecoverableNetworkError(error)) {
        try {
          const fallback = await storage.FridgeStorage.getAll(storageScope);
          setItems(fallback);
          try {
            await syncExpiringItems(fallback);
          } catch {
            // ignore
          }
        } catch (fallbackError) {
          logger.warn("Failed to load local fridge fallback:", fallbackError);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, storageScope]);

  // 初回と isAuthenticated 変更時のみ実行（loadItems を依存に含めると参照で再実行されるため避ける）
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const data = isAuthenticated
          ? await fridgeApi.getFridgeItems()
          : await storage.FridgeStorage.getAll(storageScope);
        if (!cancelled) {
          setItems(data);
          try { await syncExpiringItems(data); } catch {}
        }
      } catch (error) {
        if (!cancelled) {
          logger.warn("Failed to load fridge items:", error);
        }
        if (
          !cancelled &&
          isAuthenticated &&
          isRecoverableNetworkError(error)
        ) {
          try {
            const fallback = await storage.FridgeStorage.getAll(storageScope);
            if (!cancelled) {
              setItems(fallback);
              try {
                await syncExpiringItems(fallback);
              } catch {
                // ignore
              }
            }
          } catch (fallbackError) {
            if (!cancelled) {
              logger.warn(
                "Failed to load local fridge fallback:",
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
    async (item: Omit<FridgeItem, "id">) => {
      try {
        if (isAuthenticated) {
          const created = await fridgeApi.createFridgeItem({
            name: item.name,
            category: item.category ?? "その他",
            quantity: item.quantity,
            expiry: item.expiry ?? undefined,
            image: item.image || undefined,
          });
          setItems((prev) => {
            const next = [...prev, created];
            try { syncExpiringItems(next); } catch {}
            return next;
          });
        } else {
          const newItem: FridgeItem = {
            ...item,
            id: Date.now(),
            freshness: item.freshness ?? 50,
            category: item.category ?? "その他",
          };
          await storage.FridgeStorage.add(newItem, storageScope);
          setItems((prev) => {
            const next = [...prev, newItem];
            try { syncExpiringItems(next); } catch {}
            return next;
          });
        }
      } catch (error) {
        logger.warn("Failed to add item:", error);

        // API 到達不能時はローカル保存にフォールバックして操作不能を回避
        if (isAuthenticated && isRecoverableNetworkError(error)) {
          const fallbackItem: FridgeItem = {
            ...item,
            id: Date.now(),
            image: item.image ?? "",
            freshness: item.freshness ?? 50,
            category: item.category ?? "その他",
          };

          await storage.FridgeStorage.add(fallbackItem, storageScope);
          setItems((prev) => {
            const next = [...prev, fallbackItem];
            try {
              syncExpiringItems(next);
            } catch {
              // ignore
            }
            return next;
          });
          return;
        }

        throw error;
      }
    },
    [isAuthenticated, storageScope]
  );

  const updateItem = useCallback(
    async (id: number | string, updates: Partial<FridgeItem>) => {
      const idStr = String(id);
      try {
        if (isAuthenticated && typeof id === "string") {
          const updated = await fridgeApi.updateFridgeItem(idStr, {
            name: updates.name,
            category: updates.category,
            quantity: updates.quantity,
            expiry: updates.expiry ?? undefined,
          });
          setItems((prev) => {
            const next = prev.map((item) => (String(item.id) === idStr ? updated : item));
            try { syncExpiringItems(next); } catch {}
            return next;
          });
        } else {
          const numId = typeof id === "string" ? parseInt(id, 10) : id;
          const current = items.find((i) => String(i.id) === idStr);
          if (!current) return;
          const updatedItem = { ...current, ...updates };
          await storage.FridgeStorage.update(numId, updatedItem, storageScope);
          setItems((prev) => {
            const next = prev.map((item) => (String(item.id) === idStr ? updatedItem : item));
            try { syncExpiringItems(next); } catch {}
            return next;
          });
        }
      } catch (error) {
        logger.warn("Failed to update item:", error);
        throw error;
      }
    },
    [isAuthenticated, items, storageScope]
  );

  const removeItem = useCallback(
    async (id: number | string) => {
      try {
        if (isAuthenticated && typeof id === "string") {
          await fridgeApi.deleteFridgeItem(id);
          setItems((prev) => {
            const next = prev.filter((item) => item.id !== id);
            try { syncExpiringItems(next); } catch {}
            return next;
          });
        } else {
          const numId = typeof id === "string" ? parseInt(id, 10) : id;
          await storage.FridgeStorage.remove(numId, storageScope);
          setItems((prev) => {
            const next = prev.filter((item) => item.id !== id);
            try { syncExpiringItems(next); } catch {}
            return next;
          });
        }
      } catch (error) {
        logger.warn("Failed to remove item:", error);
        throw error;
      }
    },
    [isAuthenticated, storageScope]
  );

  const getItemById = useCallback(
    (id: number | string): FridgeItem | undefined => {
      return items.find(
        (item) => item.id === id || String(item.id) === String(id)
      );
    },
    [items]
  );

  const value = useMemo<FridgeContextType>(
    () => ({
      items,
      loading,
      addItem,
      updateItem,
      removeItem,
      reload,
      getItemById,
    }),
    [items, loading, addItem, updateItem, removeItem, reload, getItemById]
  );

  return (
    <FridgeContext.Provider value={value}>{children}</FridgeContext.Provider>
  );
}

// ============================================
// Hook
// ============================================

export function useFridge(): FridgeContextType {
  const context = useContext(FridgeContext);
  if (!context) {
    throw new Error("useFridge must be used within FridgeProvider");
  }
  return context;
}
