/**
 * 買い物リスト API（アカウント紐づけ）
 */

import type { ShoppingItem } from "@/types";
import { apiClient } from "./apiClient";

interface ShoppingItemResponse {
  id: string;
  name: string;
  quantity: string;
  category: string;
  checked: boolean;
  aiRecommended: boolean;
  price?: number;
}

function toShoppingItem(r: ShoppingItemResponse): ShoppingItem {
  return {
    id: r.id,
    name: r.name,
    quantity: r.quantity,
    category: (r.category || "その他") as ShoppingItem["category"],
    checked: r.checked,
    aiRecommended: r.aiRecommended,
    price: r.price,
  };
}

export async function getShoppingItems(): Promise<ShoppingItem[]> {
  const data = await apiClient.get<ShoppingItemResponse[]>("/api/shopping");
  const list = Array.isArray(data) ? data : [];
  return list.map(toShoppingItem);
}

export async function createShoppingItem(item: {
  name: string;
  quantity?: string;
  category?: string;
}): Promise<ShoppingItem> {
  const data = await apiClient.post<ShoppingItemResponse>(
    "/api/shopping",
    item
  );
  return toShoppingItem(data);
}

export async function updateShoppingItem(
  id: string,
  updates: Partial<{
    name: string;
    quantity: string;
    category: string;
    checked: boolean;
  }>
): Promise<ShoppingItem> {
  const data = await apiClient.put<ShoppingItemResponse>(
    `/api/shopping/${id}`,
    updates
  );
  return toShoppingItem(data);
}

export async function toggleShoppingItem(id: string): Promise<ShoppingItem> {
  const data = await apiClient.patch<ShoppingItemResponse>(
    `/api/shopping/${id}/toggle`
  );
  return toShoppingItem(data);
}

export async function deleteShoppingItem(id: string): Promise<void> {
  await apiClient.delete(`/api/shopping/${id}`);
}

export async function clearCheckedShoppingItems(): Promise<void> {
  await apiClient.post("/api/shopping/clear-checked");
}
