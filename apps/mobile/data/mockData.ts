/**
 * スマシェフ - Mock Data
 * 開発用のモックデータ
 */

import {
  FridgeItem,
  Recipe,
  RecipeDetail,
  RecipeIngredient,
  RecipeStep,
  ShoppingItem,
} from "@/types";

// ============================================
// 冷蔵庫アイテムのモックデータ
// ============================================

export const urgentFridgeItems: FridgeItem[] = [
  {
    id: 1,
    name: "和牛肩ロース",
    image: "https://images.unsplash.com/photo-1603048588665-791ca8aea617?w=200",
    expiry: "今日まで",
    quantity: "250g",
    freshness: 95,
    category: "肉・魚",
  },
  {
    id: 2,
    name: "ほうれん草",
    image: "https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=200",
    expiry: "残り1日",
    quantity: "1袋",
    freshness: 85,
    category: "野菜",
  },
];

export const stockFridgeItems: FridgeItem[] = [
  {
    id: 3,
    name: "卵 (Lサイズ)",
    image: "https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?w=200",
    expiry: "残り 8日",
    quantity: "6/10",
    freshness: 60,
    category: "乳製品",
  },
  {
    id: 4,
    name: "低脂肪牛乳",
    image: "https://images.unsplash.com/photo-1563636619-e9143da7973b?w=200",
    expiry: "残り 4日",
    quantity: "80%",
    freshness: 80,
    category: "乳製品",
    aiRecommended: true,
  },
  {
    id: 5,
    name: "にんじん",
    image: "https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?w=200",
    expiry: "残り 12日",
    quantity: "3本",
    freshness: 30,
    category: "野菜",
  },
];

// ============================================
// レシピのモックデータ
// ============================================

export const recipes: Recipe[] = [
  {
    id: 1,
    title: "ほうれん草のクリーミーパスタ",
    image: "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=400",
    time: "15分",
    matchingIngredients: 4,
    difficulty: "簡単",
    servings: 2,
  },
  {
    id: 2,
    title: "余り野菜のチキンカレー",
    image: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=400",
    time: "25分",
    matchingIngredients: 6,
    difficulty: "普通",
    servings: 4,
  },
  {
    id: 3,
    title: "サーモンのヘルシーサラダ",
    image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=400",
    time: "10分",
    matchingIngredients: 3,
    difficulty: "簡単",
    servings: 2,
  },
];

// ============================================
// レシピ詳細のモックデータ
// ============================================

const recipeIngredients: RecipeIngredient[] = [
  { id: 1, name: "ほうれん草", amount: "1袋", inStock: true },
  { id: 2, name: "パスタ", amount: "200g", inStock: true },
  { id: 3, name: "生クリーム", amount: "100ml", inStock: true },
  { id: 4, name: "にんにく", amount: "1片", inStock: true },
  { id: 5, name: "オリーブオイル", amount: "大さじ2", inStock: false },
  {
    id: 6,
    name: "パルメザンチーズ",
    amount: "適量",
    inStock: false,
    optional: true,
  },
];

const recipeSteps: RecipeStep[] = [
  {
    id: 1,
    description: "鍋にたっぷりのお湯を沸かし、塩を加えてパスタを茹でます。",
    time: "8分",
  },
  {
    id: 2,
    description:
      "ほうれん草は洗って3cm幅に切り、にんにくはみじん切りにします。",
    time: "3分",
    tip: "ほうれん草の水気はしっかり切ると、クリームソースが水っぽくなりません。",
  },
  {
    id: 3,
    description:
      "フライパンにオリーブオイルとにんにくを入れて弱火で香りを出します。",
    time: "1分",
  },
  {
    id: 4,
    description: "ほうれん草を加えてしんなりするまで炒めます。",
    time: "2分",
  },
  {
    id: 5,
    description:
      "生クリームを加えて軽く煮詰め、茹で上がったパスタを加えて絡めます。",
    time: "2分",
    tip: "パスタの茹で汁を少し加えると、ソースがよく絡みます。",
  },
  {
    id: 6,
    description: "お皿に盛り付け、お好みでパルメザンチーズをかけて完成です。",
  },
];

export const recipeDetails: RecipeDetail = {
  ...recipes[0],
  ingredients: recipeIngredients,
  steps: recipeSteps,
  tips: [
    "パスタは表示時間より1分短めに茹でると、アルデンテに仕上がります。",
    "ほうれん草の代わりに小松菜やケールでも美味しく作れます。",
    "ベーコンやきのこを加えると、さらにコクが出ます。",
  ],
  nutrition: {
    calories: 520,
    protein: 18,
    carbs: 65,
    fat: 22,
  },
};

// ============================================
// お買い物リストのモックデータ
// ============================================

export const shoppingItems: ShoppingItem[] = [
  {
    id: 1,
    name: "オリーブオイル",
    quantity: "1本",
    category: "調味料",
    checked: false,
    aiRecommended: true,
  },
  {
    id: 2,
    name: "パルメザンチーズ",
    quantity: "100g",
    category: "乳製品",
    checked: false,
  },
  {
    id: 3,
    name: "鶏もも肉",
    quantity: "300g",
    category: "肉・魚",
    checked: true,
  },
  {
    id: 4,
    name: "トマト缶",
    quantity: "2缶",
    category: "調味料",
    checked: false,
    aiRecommended: true,
  },
  {
    id: 5,
    name: "玉ねぎ",
    quantity: "3個",
    category: "野菜",
    checked: false,
  },
];

export const aiRecommendedItems: ShoppingItem[] = [
  {
    id: 101,
    name: "卵",
    quantity: "10個",
    category: "乳製品",
    checked: false,
    aiRecommended: true,
  },
  {
    id: 102,
    name: "牛乳",
    quantity: "1L",
    category: "乳製品",
    checked: false,
    aiRecommended: true,
  },
];

// ============================================
// クイック追加アイテム
// ============================================

export const quickAddItems = ["卵", "牛乳", "ほうれん草", "トマト"];

// ============================================
// カテゴリー定義
// ============================================

export const fridgeCategories = [
  "すべて",
  "野菜",
  "肉・魚",
  "乳製品",
  "調味料",
];

export const recipeFilters = [
  { id: "recommended", label: "おすすめ", icon: "star-four-points" },
  { id: "quick", label: "時短", icon: "clock-fast" },
  { id: "healthy", label: "ヘルシー", icon: "heart" },
  { id: "main", label: "メイン", icon: "silverware-fork-knife" },
];
