/**
 * Saved Recipe Service
 * 保存レシピのCRUD（ユーザー紐づけ: FavoriteRecipe + Recipe）
 */

import { z } from "zod";
import prisma from "../config/database.js";
import { getSupabaseAdmin } from "../config/supabase.js";
import { getUserDataClient, type AuthContext } from "./userDataClient.js";
import { TooManyRequestsError, UnauthorizedError } from "../utils/errors.js";

const SAVED_RECIPES_LIMITS = {
  free: 30,
  premium: 500,
} as const;

export interface SavedRecipePayload {
  id?: string;
  title: string;
  description?: string;
  image?: string;
  time: number | string;
  servings?: number;
  difficulty?: string;
  ingredients: unknown[];
  steps: unknown[];
  tips?: string[];
  category?: string;
  tags?: string[];
  aiGenerated?: boolean;
}

function recipeToDb(recipe: SavedRecipePayload) {
  return {
    title: recipe.title,
    description: recipe.description ?? null,
    image: recipe.image ?? null,
    time:
      typeof recipe.time === "string"
        ? parseInt(recipe.time, 10) || 0
        : recipe.time,
    servings: recipe.servings ?? 2,
    difficulty: recipe.difficulty ?? "普通",
    ingredients: JSON.stringify(recipe.ingredients),
    steps: JSON.stringify(recipe.steps),
    tips: recipe.tips ? JSON.stringify(recipe.tips) : null,
    category: recipe.category ?? "その他",
    tags: Array.isArray(recipe.tags) ? recipe.tags.join(",") : "",
    aiGenerated: recipe.aiGenerated ?? false,
  };
}

// Prisma は Date、Data API は ISO 文字列を返す。JSON 列も API 応答へ変換する前に確認する。
const recipeRowSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  image: z.string().nullable(),
  time: z.number(),
  servings: z.number(),
  difficulty: z.string(),
  ingredients: z.string(),
  steps: z.string(),
  tips: z.string().nullable(),
  category: z.string(),
  tags: z.string(),
  aiGenerated: z.boolean(),
  createdAt: z.union([z.date(), z.string()]),
});

const favoriteRowSchema = z.object({
  recipe: recipeRowSchema.nullish(),
});

function parseJsonArray(value: string): unknown[] {
  return z.array(z.unknown()).parse(JSON.parse(value));
}

function dbToRecipe(row: unknown) {
  const recipe = recipeRowSchema.parse(row);
  const createdAt =
    recipe.createdAt instanceof Date
      ? recipe.createdAt
      : new Date(recipe.createdAt);
  if (Number.isNaN(createdAt.getTime())) {
    throw new Error("Invalid recipe creation date");
  }
  return {
    id: recipe.id,
    title: recipe.title,
    description: recipe.description ?? undefined,
    image: recipe.image ?? undefined,
    time: String(recipe.time),
    servings: recipe.servings,
    difficulty: recipe.difficulty,
    ingredients: parseJsonArray(recipe.ingredients || "[]"),
    steps: parseJsonArray(recipe.steps || "[]"),
    tips: recipe.tips
      ? z.array(z.string()).parse(JSON.parse(recipe.tips))
      : undefined,
    category: recipe.category,
    tags: recipe.tags ? recipe.tags.split(",").filter(Boolean) : [],
    aiGenerated: recipe.aiGenerated,
    savedAt: createdAt.toISOString(),
  };
}

function assertWithinSavedRecipeLimit(count: number, isPaid: boolean) {
  const limit = isPaid
    ? SAVED_RECIPES_LIMITS.premium
    : SAVED_RECIPES_LIMITS.free;
  if (count < limit) return;
  throw new TooManyRequestsError(
    isPaid
      ? `保存できるレシピは最大${SAVED_RECIPES_LIMITS.premium}件までです`
      : `無料プランの保存上限（最大${SAVED_RECIPES_LIMITS.free}件）に達しました。プレミアムなら最大${SAVED_RECIPES_LIMITS.premium}件まで保存できます。`
  );
}

export async function getSavedRecipes(userId: string, context?: AuthContext) {
  const supabase = getUserDataClient(context);
  if (supabase) {
    const { data, error } = await supabase
      .from("favorite_recipes")
      .select("recipe:recipes(*)")
      .eq("userId", userId)
      .order("createdAt", { ascending: false });
    if (error) {
      throw new Error(error.message);
    }
    return (data ?? []).flatMap((row) => {
      const { recipe } = favoriteRowSchema.parse(row);
      return recipe ? [dbToRecipe(recipe)] : [];
    });
  }

  const favorites = await prisma.favoriteRecipe.findMany({
    where: { userId },
    include: { recipe: true },
    orderBy: { createdAt: "desc" },
  });
  return favorites.map((f) => dbToRecipe(f.recipe));
}

export async function saveRecipe(
  userId: string,
  recipe: SavedRecipePayload,
  options: { isPaid?: boolean } = {},
  context?: AuthContext
) {
  // Supabase 認証の設定不足は引き続き拒否する。書き込みは認証済み API に限定し、
  // PostgREST の authenticated ロールには INSERT を許可しない。
  getUserDataClient(context);
  return prisma.$transaction(async (tx) => {
    // 同一ユーザーの保存を直列化し、同時リクエストによる件数制限の迂回を防ぐ。
    const users = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "users" WHERE "id" = ${userId} FOR UPDATE
    `;
    if (users.length === 0) {
      throw new UnauthorizedError("ユーザーが見つかりません");
    }
    const savedCount = await tx.favoriteRecipe.count({ where: { userId } });
    assertWithinSavedRecipeLimit(savedCount, options.isPaid ?? false);

    const created = await tx.recipe.create({
      data: { ...recipeToDb(recipe), viewCount: 0 },
    });
    await tx.favoriteRecipe.create({
      data: { userId, recipeId: created.id },
    });
    return dbToRecipe(created);
  });
}

export async function unsaveRecipe(
  userId: string,
  recipeId: string,
  context?: AuthContext
) {
  const supabase = getUserDataClient(context);
  if (supabase) {
    const { data: fav, error: fetchError } = await supabase
      .from("favorite_recipes")
      .select("id")
      .eq("userId", userId)
      .eq("recipeId", recipeId)
      .maybeSingle();
    if (fetchError) {
      throw new Error(fetchError.message);
    }
    if (!fav) return false;

    const { error: deleteError } = await supabase
      .from("favorite_recipes")
      .delete()
      .eq("id", fav.id);
    if (deleteError) {
      throw new Error(deleteError.message);
    }

    // authenticated には recipes の DELETE 権限がないため、未参照行だけ管理クライアントで掃除する。
    const admin = getSupabaseAdmin();
    if (admin) {
      const { count, error: countError } = await admin
        .from("favorite_recipes")
        .select("id", { count: "exact", head: true })
        .eq("recipeId", recipeId);
      if (!countError && (count ?? 0) === 0) {
        await admin.from("recipes").delete().eq("id", recipeId);
      }
    }
    return true;
  }

  const fav = await prisma.favoriteRecipe.findFirst({
    where: { userId, recipeId },
  });
  if (!fav) return false;
  await prisma.favoriteRecipe.delete({ where: { id: fav.id } });
  const otherFavs = await prisma.favoriteRecipe.count({ where: { recipeId } });
  if (otherFavs === 0) {
    await prisma.recipe.delete({ where: { id: recipeId } }).catch(() => {});
  }
  return true;
}

export async function isSaved(
  userId: string,
  recipeId: string,
  context?: AuthContext
) {
  const supabase = getUserDataClient(context);
  if (supabase) {
    const { data, error } = await supabase
      .from("favorite_recipes")
      .select("id")
      .eq("userId", userId)
      .eq("recipeId", recipeId)
      .maybeSingle();
    if (error) {
      throw new Error(error.message);
    }
    return !!data;
  }

  const fav = await prisma.favoriteRecipe.findFirst({
    where: { userId, recipeId },
  });
  return !!fav;
}
