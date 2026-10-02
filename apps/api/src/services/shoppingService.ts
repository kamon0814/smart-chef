/**
 * Shopping Service
 * 買い物リストのCRUD（ユーザー紐づけ）
 */

import { nanoid } from "nanoid";
import { z } from "zod";
import prisma from "../config/database.js";
import { getUserDataClient, type AuthContext } from "./userDataClient.js";

export interface ShoppingItemResponse {
  id: string;
  name: string;
  quantity: string;
  category: string;
  checked: boolean;
  aiRecommended: boolean;
  price?: number;
}

// Supabase REST の戻り値には生成型がないため、API に返す項目を境界で検証する。
const shoppingRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  quantity: z.string(),
  category: z.string(),
  checked: z.boolean(),
  aiRecommended: z.boolean(),
  price: z.number().nullable().optional(),
});

function toResponse(row: unknown): ShoppingItemResponse {
  const item = shoppingRowSchema.parse(row);
  return {
    id: item.id,
    name: item.name,
    quantity: item.quantity,
    category: item.category,
    checked: item.checked,
    aiRecommended: item.aiRecommended,
    price: item.price ?? undefined,
  };
}



export async function getShoppingItems(userId: string, context?: AuthContext) {
  const supabase = getUserDataClient(context);
  if (supabase) {
    const { data, error } = await supabase
      .from("shopping_items")
      .select("*")
      .eq("userId", userId)
      .order("checked", { ascending: true })
      .order("createdAt", { ascending: false });
    if (error) {
      throw new Error(error.message);
    }
    return (data ?? []).map(toResponse);
  }

  const rows = await prisma.shoppingItem.findMany({
    where: { userId },
    orderBy: [{ checked: "asc" }, { createdAt: "desc" }],
  });
  return rows.map(toResponse);
}

export async function createShoppingItem(
  userId: string,
  data: { name: string; quantity?: string; category?: string; price?: number },
  context?: AuthContext
) {
  if (!userId || typeof userId !== "string") {
    throw new Error("userId is required");
  }

  const supabase = getUserDataClient(context);

  // Prisma の既定値は REST 挿入時には働かないため、Supabase 経路だけ ID を付ける。
  const id = supabase ? nanoid() : undefined;

  const payload = {
    ...(id && { id }),
    userId,
    name: String(data.name ?? "").trim() || "未設定",
    quantity: data.quantity != null ? String(data.quantity) : "1",
    category: data.category != null ? String(data.category) : "その他",
    checked: false,
    price: typeof data.price === "number" ? data.price : null,
    updatedAt: new Date().toISOString(),
  };

  if (supabase) {
    const { data: row, error } = await supabase
      .from("shopping_items")
      .insert(payload)
      .select("*")
      .single();
    if (error || !row) {
      throw new Error(error?.message || "Failed to create shopping item");
    }
    return toResponse(row);
  }

  const row = await prisma.shoppingItem.create({
    data: payload,
  });
  return toResponse(row);
}

export async function updateShoppingItem(
  userId: string,
  id: string,
  data: Partial<{
    name: string;
    quantity: string;
    category: string;
    checked: boolean;
    price: number;
  }>,
  context?: AuthContext
) {
  const supabase = getUserDataClient(context);
  if (supabase) {
    // Prisma は @updatedAt を処理するが、REST 経路では更新日時を明示する。
    const payload: Record<string, string | number | boolean> = {
      updatedAt: new Date().toISOString(),
    };
    if (data.name != null) payload.name = data.name;
    if (data.quantity != null) payload.quantity = data.quantity;
    if (data.category != null) payload.category = data.category;
    if (data.checked != null) payload.checked = data.checked;
    if (data.price != null) payload.price = data.price;

    const { data: row, error } = await supabase
      .from("shopping_items")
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

  const existing = await prisma.shoppingItem.findFirst({
    where: { id, userId },
  });
  if (!existing) return null;

  const row = await prisma.shoppingItem.update({
    where: { id },
    data: {
      ...(data.name != null && { name: data.name }),
      ...(data.quantity != null && { quantity: data.quantity }),
      ...(data.category != null && { category: data.category }),
      ...(data.checked != null && { checked: data.checked }),
      ...(data.price != null && { price: data.price }),
    },
  });
  return toResponse(row);
}

export async function toggleCheck(
  userId: string,
  id: string,
  context?: AuthContext
) {
  const supabase = getUserDataClient(context);
  if (supabase) {
    const { data: existing, error: fetchError } = await supabase
      .from("shopping_items")
      .select("id, checked")
      .eq("id", id)
      .eq("userId", userId)
      .maybeSingle();
    if (fetchError) {
      throw new Error(fetchError.message);
    }
    if (!existing) return null;
    const { data: row, error } = await supabase
      .from("shopping_items")
      .update({
        checked: !existing.checked,
        updatedAt: new Date().toISOString(),
      })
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

  const existing = await prisma.shoppingItem.findFirst({
    where: { id, userId },
  });
  if (!existing) return null;
  const row = await prisma.shoppingItem.update({
    where: { id },
    data: { checked: !existing.checked },
  });
  return toResponse(row);
}

export async function deleteShoppingItem(
  userId: string,
  id: string,
  context?: AuthContext
) {
  const supabase = getUserDataClient(context);
  if (supabase) {
    const { data, error } = await supabase
      .from("shopping_items")
      .delete()
      .eq("id", id)
      .eq("userId", userId)
      .select("id");
    if (error) {
      throw new Error(error.message);
    }
    return (data ?? []).length > 0;
  }

  const existing = await prisma.shoppingItem.findFirst({
    where: { id, userId },
  });
  if (!existing) return false;
  await prisma.shoppingItem.delete({ where: { id } });
  return true;
}

export async function clearChecked(userId: string, context?: AuthContext) {
  const supabase = getUserDataClient(context);
  if (supabase) {
    const { error } = await supabase
      .from("shopping_items")
      .delete()
      .eq("userId", userId)
      .eq("checked", true);
    if (error) {
      throw new Error(error.message);
    }
    return;
  }

  await prisma.shoppingItem.deleteMany({
    where: { userId, checked: true },
  });
}
