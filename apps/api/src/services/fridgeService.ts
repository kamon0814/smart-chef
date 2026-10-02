/**
 * Fridge Service
 * 冷蔵庫アイテムのCRUD（ユーザー紐づけ）
 */

import { nanoid } from "nanoid";
import { z } from "zod";
import prisma from "../config/database.js";
import { getUserDataClient, type AuthContext } from "./userDataClient.js";

/** アプリ用レスポンス（expiry は YYYY-MM-DD 文字列） */
export interface FridgeItemResponse {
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

// Prisma は Date、Supabase Data API は文字列で日時を返すため、境界で両方を検証する。
const fridgeRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string(),
  quantity: z.string(),
  unit: z.string().nullable(),
  image: z.string().nullable(),
  expiryDate: z.union([z.date(), z.string()]).nullable(),
  freshness: z.number(),
  aiRecommended: z.boolean(),
  notes: z.string().nullable(),
});

function toResponse(row: unknown): FridgeItemResponse {
  const item = fridgeRowSchema.parse(row);
  const expiryDate =
    item.expiryDate === null
      ? null
      : item.expiryDate instanceof Date
        ? item.expiryDate
        : new Date(item.expiryDate);
  if (expiryDate && Number.isNaN(expiryDate.getTime())) {
    throw new Error("Invalid fridge item expiry date");
  }
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    quantity: item.quantity,
    unit: item.unit ?? undefined,
    image: item.image ?? undefined,
    expiry: expiryDate ? expiryDate.toISOString().slice(0, 10) : null,
    freshness: item.freshness,
    aiRecommended: item.aiRecommended,
    notes: item.notes ?? undefined,
  };
}

// DB ごとの NULL の並び順に依存せず、期限未設定の食材を最後に表示する。
function sortByExpiry(items: FridgeItemResponse[]) {
  return items.sort((a, b) => {
    if (!a.expiry) return b.expiry ? 1 : 0;
    if (!b.expiry) return -1;
    return a.expiry.localeCompare(b.expiry);
  });
}

function normalizeCategory(value: unknown): string {
  return typeof value === "string" && value.trim() ? value.trim() : "その他";
}

function toISODate(value?: string) {
  if (!value || !String(value).trim()) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export async function getFridgeItems(userId: string, context?: AuthContext) {
  const supabase = getUserDataClient(context);
  if (supabase) {
    const { data, error } = await supabase
      .from("fridge_items")
      .select("*")
      .eq("userId", userId)
      .order("expiryDate", { ascending: true });
    if (error) {
      throw new Error(error.message);
    }
    return sortByExpiry((data ?? []).map(toResponse));
  }

  const rows = await prisma.fridgeItem.findMany({
    where: { userId },
    orderBy: [{ expiryDate: "asc" }],
  });
  return sortByExpiry(rows.map(toResponse));
}

export async function createFridgeItem(
  userId: string,
  data: {
    name: string;
    category: string;
    quantity: string;
    unit?: string;
    image?: string;
    purchaseDate?: string;
    expiry?: string;
    notes?: string;
  },
  context?: AuthContext
) {
  if (!userId || typeof userId !== "string") {
    throw new Error("userId is required");
  }

  const category = normalizeCategory(data.category);

  const expiryDate = toISODate(data.expiry);
  const purchaseDate = toISODate(data.purchaseDate);

  const supabase = getUserDataClient(context);
  if (supabase) {
    // Prisma の @default(cuid()) は Data API 経由では働かないため ID を渡す。
    const id = nanoid();
    const now = new Date().toISOString();
    const { data: row, error } = await supabase
      .from("fridge_items")
      .insert({
        id,
        userId,
        name: data.name,
        category,
        quantity: data.quantity,
        unit: data.unit ?? null,
        image: data.image ?? null,
        purchaseDate,
        expiryDate,
        freshness: 100,
        aiRecommended: false,
        notes: data.notes ?? null,
        updatedAt: now,
      })
      .select("*")
      .single();
    if (error || !row) {
      throw new Error(error?.message || "Failed to create fridge item");
    }
    return toResponse(row);
  }

  const row = await prisma.fridgeItem.create({
    data: {
      userId,
      name: data.name,
      category,
      quantity: data.quantity,
      unit: data.unit ?? null,
      image: data.image ?? null,
      purchaseDate: purchaseDate ? new Date(purchaseDate) : null,
      expiryDate: expiryDate ? new Date(expiryDate) : null,
      freshness: 100,
      aiRecommended: false,
      notes: data.notes ?? null,
    },
  });
  return toResponse(row);
}

export async function updateFridgeItem(
  userId: string,
  id: string,
  data: Partial<{
    name: string;
    category: string;
    quantity: string;
    unit: string;
    image: string;
    expiry: string;
    notes: string;
  }>,
  context?: AuthContext
) {
  const category =
    data.category != null ? normalizeCategory(data.category) : undefined;
  // プロパティが無ければ保持し、明示された空値なら期限を解除する。
  const hasExpiry = Object.prototype.hasOwnProperty.call(data, "expiry");
  const expiryDate = hasExpiry ? toISODate(data.expiry) : undefined;
  const supabase = getUserDataClient(context);
  if (supabase) {
    // Prisma の @updatedAt は Data API の更新では働かない。
    const payload: Record<string, string | null> = {
      updatedAt: new Date().toISOString(),
    };
    if (data.name != null) payload.name = data.name;
    if (category !== undefined) payload.category = category;
    if (data.quantity != null) payload.quantity = data.quantity;
    if (data.unit != null) payload.unit = data.unit;
    if (data.image != null) payload.image = data.image;
    if (data.notes != null) payload.notes = data.notes;
    if (expiryDate !== undefined) payload.expiryDate = expiryDate;

    const { data: row, error } = await supabase
      .from("fridge_items")
      .update(payload)
      .eq("id", id)
      .eq("userId", userId)
      .select("*")
      .maybeSingle();
    if (error) {
      throw new Error(error.message);
    }
    if (!row) return null;
    return toResponse(row);
  }

  const existing = await prisma.fridgeItem.findFirst({
    where: { id, userId },
  });
  if (!existing) return null;

  const row = await prisma.fridgeItem.update({
    where: { id },
    data: {
      ...(data.name != null && { name: data.name }),
      ...(category !== undefined && { category }),
      ...(data.quantity != null && { quantity: data.quantity }),
      ...(data.unit != null && { unit: data.unit }),
      ...(data.image != null && { image: data.image }),
      ...(data.notes != null && { notes: data.notes }),
      ...(expiryDate !== undefined && {
        expiryDate: expiryDate ? new Date(expiryDate) : null,
      }),
    },
  });
  return toResponse(row);
}

export async function deleteFridgeItem(
  userId: string,
  id: string,
  context?: AuthContext
) {
  const supabase = getUserDataClient(context);
  if (supabase) {
    const { data, error } = await supabase
      .from("fridge_items")
      .delete()
      .eq("id", id)
      .eq("userId", userId)
      .select("id");
    if (error) {
      throw new Error(error.message);
    }
    return (data ?? []).length > 0;
  }

  const existing = await prisma.fridgeItem.findFirst({
    where: { id, userId },
  });
  if (!existing) return false;
  await prisma.fridgeItem.delete({ where: { id } });
  return true;
}
