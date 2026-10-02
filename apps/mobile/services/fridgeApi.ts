/**
 * 冷蔵庫 API（アカウント紐づけ）
 */

import type { FridgeItem } from "@/types";
import { apiClient } from "./apiClient";

interface FridgeItemResponse {
  id: string;
  name: string;
  category: string;
  quantity: string;
  unit?: string;
  image?: string;
  expiry: string | null;
  freshness: number;
  aiRecommended: boolean;
  notes?: string;
}

function toFridgeItem(r: FridgeItemResponse): FridgeItem {
  return {
    id: r.id,
    name: r.name,
    image: r.image ?? "",
    expiry: r.expiry,
    quantity: r.quantity,
    freshness: r.freshness,
    category: r.category as FridgeItem["category"],
    aiRecommended: r.aiRecommended,
  };
}

export async function getFridgeItems(): Promise<FridgeItem[]> {
  const data = await apiClient.get<FridgeItemResponse[]>("/api/fridge");
  const list = Array.isArray(data) ? data : [];
  return list.map(toFridgeItem);
}

export async function createFridgeItem(item: {
  name: string;
  category: string;
  quantity: string;
  expiry?: string;
  image?: string;
  notes?: string;
}): Promise<FridgeItem> {
  const data = await apiClient.post<FridgeItemResponse>("/api/fridge", item);
  return toFridgeItem(data);
}

export async function updateFridgeItem(
  id: string,
  updates: Partial<{
    name: string;
    category: string;
    quantity: string;
    expiry: string;
    notes: string;
  }>
): Promise<FridgeItem> {
  const data = await apiClient.put<FridgeItemResponse>(
    `/api/fridge/${id}`,
    updates
  );
  return toFridgeItem(data);
}

export async function deleteFridgeItem(id: string): Promise<void> {
  await apiClient.delete(`/api/fridge/${id}`);
}
