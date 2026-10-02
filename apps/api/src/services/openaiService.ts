/**
 * OpenAI Service
 */

import OpenAI from "openai";
import { env } from "../config/env.js";
import type {
  GenerateRecipeRequest,
  Recipe,
  ScanResult,
} from "../types/index.js";
import { ExternalAPIError } from "../utils/errors.js";

const openai = new OpenAI({
  apiKey: env.openai.apiKey,
});

/**
 * 画像から食材を認識（冷蔵庫スキャン用）
 */
export async function scanFoodImage(imageBase64: string): Promise<ScanResult> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // 最新の視覚モデルを使用
      temperature: 0, // 最大精度
      messages: [
        {
          role: "system",
          content: `あなたは30年以上の経験を持つプロの食材鑑定士です。
画像に写っている全ての食材を、種類・鮮度・数量を正確に判断してください。

【食材認識の原則】
1. **全ての食材を漏れなく認識** - 小さい食材も見逃さない
2. **種類を正確に特定** - 似た食材を区別（例：ねぎと長ねぎ、玉ねぎ）
3. **鮮度を視覚的に判断** - 色、ツヤ、しおれ具合から判断
4. **数量を数える** - 重なっていても正確に
5. **パッケージも読み取る** - ラベル、商品名も確認

【鮮度の判断基準】
- 新鮮：色が鮮やか、ツヤがある、しっかりしている
- 普通：色が少し落ちる、多少のしおれ
- やや古い：変色、しおれ、傷がある`,
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `この画像に写っている食材を、プロの食材鑑定士として完璧に認識してください。

【段階的な認識手順】

ステップ1: 画像全体を観察
- 照明、角度、鮮明さを確認
- 食材の配置を把握
- 重なっている食材を特定

ステップ2: 食材を1つずつ認識
各食材について：
1. 種類を特定（正確な名称）
2. 数量を数える（見える範囲で）
3. 鮮度を判断（色、ツヤ、状態）
4. カテゴリーを分類
5. 賞味期限を推定

ステップ3: パッケージ商品の確認
- **商品名を一文字も省略せずに全て読み取る**（最重要！）
- 一般化・要約は禁止（「Wマヨソース」などの詳細も全て読む）
- ひらがな/カタカナの違いを保持
- 加工食品かどうか判断
- 適切なカテゴリーに分類

【賞味期限の推定基準（厳密に）】
野菜-葉物: 3-5日 | 野菜-根菜: 7-14日 | 果物: 5-7日
肉類: 2-3日 | 魚類: 1-2日 | 乳製品: 7-10日 | 卵: 14日
パン: 3-5日 | 豆腐/納豆: 5-7日 | 加工食品: 30-90日
飲料: 30-180日 | 調味料: 180-365日

【出力仕様】
{
  "items": [
    {
      "name": "食材名（日本語、正確に）",
      "quantity": "数量（目視判断）",
      "category": "カテゴリー",
      "freshness": "鮮度（新鮮/普通/やや古い）",
      "confidence": "確信度（high/medium/low）",
      "estimatedExpiryDays": 日数（数値）
    }
  ]
}

【重要な原則】
✓ 全ての食材を漏れなく認識
✓ 種類を正確に特定
✓ **パッケージ商品名は一文字も省略せず全て読む**
✓ **一般化・要約は絶対禁止**（「デカうまWマヨソース焼そば」を「焼きそば」にしない）
✓ 鮮度を客観的に判断
✓ 数量は見える範囲で正確に
✓ 不明な食材も推測
✓ 説明文は不要、JSONのみ

必ず上記の手順に従い、完璧な精度で認識してください。`,
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${imageBase64}`,
              },
            },
          ],
        },
      ],
      max_tokens: 1500, // 速度最適化：ほとんどのレスポンスは1500トークン以下で十分
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("OpenAI APIからのレスポンスが空です");
    }

    // JSONを抽出（```json ``` で囲まれている場合に対応）
    const jsonMatch =
      content.match(/```json\s*([\s\S]*?)\s*```/) ||
      content.match(/\{[\s\S]*\}/);

    if (!jsonMatch) {
      throw new Error("JSON形式のレスポンスが得られませんでした");
    }

    const jsonStr = jsonMatch[1] || jsonMatch[0];
    const result = JSON.parse(jsonStr);

    return {
      success: true,
      items: result.items || [],
      timestamp: new Date().toISOString(),
    };
  } catch (error: any) {
    throw new ExternalAPIError(
      `食材認識に失敗しました: ${error.message}`,
      error
    );
  }
}
/**
 * 冷蔵庫の食材からレシピを生成
 */
export async function generateRecipe(
  request: GenerateRecipeRequest
): Promise<Recipe> {
  try {
    const { ingredients, preferences, locale } = request;
    const isEnglish = locale === "en";

    // 詳細で具体的なレシピを生成するプロンプト
    const prompt = isEnglish
      ? `Using the following ingredients, propose ONE detailed and practical recipe in English.

[Available ingredients]
${ingredients.join(", ")}

Important: Items near the top of the list are close to expiry. Prioritize them as main ingredients (especially the first three).

[Constraints]
- Cooking time: ${preferences?.time || 30} minutes or less
- Servings: ${preferences?.servings || 2} servings
${
  preferences?.dietaryRestrictions?.length
    ? `- Dietary restrictions: ${preferences.dietaryRestrictions.join(", ")}`
    : ""
}

Important: All ingredient amounts must scale to the specified servings.
- Example: 2 servings -> 1 onion, 4 servings -> 2 onions
- Avoid inconsistencies where the written servings do not match the actual amounts
- Each ingredient "amount" must accurately reflect the servings

[Key requirements]
1. Propose a common, tasty, everyday recipe (most important).
2. Prioritize ingredients near expiry, but avoid unnatural combinations.
3. Always specify concrete amounts (e.g., 1 tbsp, 1/2 onion, 100g).
4. In each step description, include amounts when referencing ingredients.
5. Steps must be very detailed (2-3 sentences) and include heat level, time, visual cues, and reasoning.
6. Provide practical cooking tips and rationale.
7. Suggest substitutions if needed.
8. Describe finish cues (color, aroma, texture).
9. Use up ingredients close to expiry.

[Forbidden]
- Unnatural combinations
- Experimental techniques
- Unpopular recipes

[Output JSON format]
{
  "title": "Attractive recipe name",
  "description": "Key features and taste points (2-3 lines)",
  "time": Cooking time (minutes),
  "servings": Servings (must match amounts),
  "difficulty": "Easy/Normal/Hard",
  "ingredients": [
    {
      "id": "1",
      "name": "Ingredient name",
      "amount": "1 tbsp (about 15ml)",
      "optional": false
    }
  ],
  "steps": [
    {
      "id": "1",
      "description": "Very detailed steps. Always include amounts when ingredients appear, plus heat level, time, visual cues, and reasoning.",
      "time": Step time (minutes),
      "tip": "Specific tip for this step"
    }
  ],
  "tips": [
    "Overall cooking tip",
    "Substitution suggestion",
    "Storage tip",
    "Plating tip"
  ],
  "category": "Main/Side/Soup/Dessert",
  "tags": ["Japanese", "Quick", "Healthy"]
}`
      : `以下の食材を使って、詳細で実践的なレシピを1つ提案してください。

【利用可能な食材】
${ingredients.join(", ")}

⚠️ **重要**: リストの最初の方にある食材は賞味期限が近いので、**優先的に使用してください**。
特に先頭から3つまでの食材は、できるだけメイン材料として活用してください。

【条件】
- 調理時間: ${preferences?.time || 30}分以内
- 人数: ${preferences?.servings || 2}人分
${
  preferences?.dietaryRestrictions?.length
    ? `- 食事制限: ${preferences.dietaryRestrictions.join(", ")}`
    : ""
}

⚠️ **重要**: servings（人数）で指定した人数分の材料を必ず計算してください。
- 例：2人分なら「玉ねぎ1個」、4人分なら「玉ねぎ2個」のように、人数に比例して分量を調整
- 1人前と書いてあるのに実際は3人前分の材料になっている、などの不整合は絶対に避ける
- ingredients の各 "amount" は、指定した人数分に正確に対応した分量を記載

【レシピ作成の重要ポイント】
1. **一般的で美味しい料理を提案**（最重要！）
   - 定番の家庭料理、人気の料理を優先
   - 誰もが知っている料理、実際に作りたくなる料理
   - 奇抜な組み合わせや実験的な料理は避ける
   - 食材の相性が良い、実績のある組み合わせを選ぶ

2. **賞味期限が近い食材を優先**: リストの最初の方の食材を主役にする
   - ただし、不自然な組み合わせは避け、一般的な料理の範囲内で活用

3. **材料の分量を必ず記載**: ingredients の各 "amount" を必ず具体的に（大さじ1、1/2個、100g など）

4. **作り方の各ステップに分量を書く**: steps の各 description で材料を出すときは**必ず分量も書く**（例：玉ねぎ1/2個をみじん切りに、油大さじ1を熱したフライパンで、醤油大さじ1を加える）

5. **調理手順を非常に詳細に**（最重要！）:
   - 各ステップは最低でも2-3文で説明する
   - 火加減（強火/中火/弱火）を必ず明記
   - 調理時間を具体的に記載（例：約3分、5分ほど）
   - 見た目の変化を詳しく説明（例：透明になるまで、きつね色になるまで、ふつふつしてくるまで）
   - 状態の確認方法も記載（例：菜箸で刺してすっと通れば完成）
   - 「なぜそうするのか」の理由も含める

6. **調理のコツを具体的に**: なぜそうするのか理由も含めて

7. **代替材料を提案**: 無い材料があった場合の代用品

8. **仕上がりの目安を明示**: 色、香り、食感など

9. **食材を無駄にしない**: 賞味期限が近い食材を使い切る工夫

【禁止事項】
❌ 奇抜な組み合わせ（例：ヨーグルトとドレッシングのチャーハンなど）
❌ 一般的でない調理法
❌ 実験的すぎる料理
❌ 食材の相性が悪い組み合わせ
❌ 誰も作りたくならない料理

【出力JSON形式】
{
  "title": "魅力的なレシピ名",
  "description": "このレシピの特徴や美味しさのポイント（2-3行）",
  "time": 調理時間（分）,
  "servings": 人数（この人数分の材料を必ず計算すること）,
  "difficulty": "簡単/普通/難しい"（調理技術の複雑さで判定：簡単=炒める・茹でるなど基本のみ、普通=焼く・煮るなど中程度、難しい=揚げる・オーブンなど高度）,
  "ingredients": [
    {
      "id": "1",
      "name": "材料名",
      "amount": "大さじ2（約30ml）",
      "optional": false
    }
  ],
  "steps": [
    {
      "id": "1",
      "description": "非常に詳細な手順。材料を出すときは必ず分量を書く（例：玉ねぎ1/2個をみじん切りにし、油大さじ1を熱したフライパンで中火にかけ、玉ねぎを加えて透明になるまで約3分炒める。醤油大さじ1を加えて味を整える）。火加減・時間・見た目の変化・理由も含める。",
      "time": 各ステップの所要時間（分）,
      "tip": "このステップのコツや注意点（具体的に、理由も含める）"
    }
  ],
  "tips": [
    "調理全体のコツ1（具体的に）",
    "代替材料の提案（○○がない場合は△△で代用可能）",
    "保存方法（冷蔵庫で2-3日保存可能など）",
    "盛り付けのコツ"
  ],
  "category": "主菜/副菜/汁物/デザート",
  "tags": ["和食", "時短", "ヘルシー"]
}`;

    const response = await openai.chat.completions.create({
      model: env.openai.model,
      messages: [
        {
          role: "system",
          content: `あなたは30年以上の経験を持つプロの料理人です。
初心者でも失敗しないよう、**一般的で美味しい定番料理**を提案してください。

【レシピ作成の最優先原則】
🌟 **一般的で美味しい料理を提案する**（最重要！）
- 定番の家庭料理（肉じゃが、生姜焼き、カレー、ハンバーグ、炒め物など）
- 誰もが知っている人気料理
- 実際に作りたくなる、食べたくなる料理
- 食材の相性が良い、実績のある組み合わせ
- 王道の調理法を使う

【禁止事項】
❌ 奇抜な食材の組み合わせ（例：ヨーグルト×ドレッシング×チャーハン）
❌ 一般的でない調理法
❌ 実験的すぎる料理
❌ 食材の相性が悪い組み合わせ
❌ 「創作料理」や「斬新な組み合わせ」は避ける

【レシピ作成の原則】
1. **一般的で美味しい料理を優先**（最重要！）
2. **賞味期限が近い食材を優先的に使う** - リストの最初の方の食材をメインに
   - ただし、不自然な組み合わせは避け、定番料理の範囲内で活用
3. **難易度の判定基準（調理技術の複雑さ）**：
   - 「簡単」: 炒める、茹でる、和えるなど基本的な調理法のみ
   - 「普通」: 焼く、煮る、蒸すなど中程度の調理技術が必要
   - 「難しい」: 揚げる、オーブンを使う、温度管理が重要など高度な調理技術が必要
4. **servings（人数）に応じた分量計算**：
   - 指定した人数分の材料を必ず計算すること
   - 例：2人分なら「玉ねぎ1個」、4人分なら「玉ねぎ2個」のように、人数に比例して分量を調整
   - 1人前と書いてあるのに実際は3人前分の材料になっている、などの不整合は絶対に避ける
5. **食材を無駄にしない**: 賞味期限が近い食材を効率的に消費
6. **調理手順は非常に詳細に**（最重要！）:
   - 各ステップは最低2-3文で説明
   - 火加減、時間、見た目の変化、理由を全て含める
   - 初心者が迷わないよう、具体的に書く
7. 分量は正確に（大さじ1 = 15ml、小さじ1 = 5ml、1カップ = 200ml）
8. 火加減を明確に（強火/中火/弱火/とろ火）
9. 時間を具体的に（約○分、○分ほど）
10. 見た目の変化を記述（透明になるまで、きつね色になるまで）
11. 失敗しないコツを必ず含める
12. 代替材料も提案する

【料理の選び方】
✓ まず定番料理を思い浮かべる（生姜焼き、野菜炒め、味噌汁、カレーなど）
✓ その定番料理に食材を当てはめる
✓ 食材の相性が良いか確認
✓ 一般的な調理法で作れるか確認
✓ 実際に美味しいと思えるか確認`,
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      response_format: { type: "json_object" },
      max_tokens: 2500, // 詳細なレシピのためトークン数を増加
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("OpenAI APIからのレスポンスが空です");
    }

    const recipeData = JSON.parse(content);

    return {
      id: "", // DBに保存する際に生成
      ...recipeData,
      aiGenerated: true,
      viewCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error: any) {
    throw new ExternalAPIError(
      `レシピ生成に失敗しました: ${error.message}`,
      error
    );
  }
}

/**
 * レシピの提案（複数）
 * 一度に複数の異なるレシピを生成（重複を避ける）
 */
export async function suggestRecipes(
  ingredients: string[],
  count: number = 2,
  category?: string,
  preferences?: {
    time?: number;
    servings?: number;
    dietaryRestrictions?: string[];
  },
  locale?: "ja" | "en"
): Promise<Recipe[]> {
  try {
    const recipeCount = Math.min(count, 2);
    const isEnglish = locale === "en";

    // カテゴリーに応じた指示を追加
    const categoryInstruction = category
      ? isEnglish
        ? `\n\n[Important] Prioritize recipes suitable for ${category}.`
        : `\n\n【重要】${category}に適したレシピを提案してください。\n- ${category}にふさわしい料理を優先的に提案\n- ${category}の雰囲気や特徴を活かしたレシピ\n- ${category}として食べたい料理を中心に`
      : "";

    // 好み設定に応じた指示を追加
    const preferencesInstruction = preferences
      ? (() => {
          const parts: string[] = [];
          if (preferences.time) {
            parts.push(
              isEnglish
                ? `Cooking time: within ${preferences.time} minutes`
                : `調理時間: ${preferences.time}分以内`
            );
          }
          if (preferences.servings) {
            parts.push(
              isEnglish
                ? `Servings: ${preferences.servings}`
                : `人数: ${preferences.servings}人分`
            );
          }
          if (preferences.dietaryRestrictions?.length) {
            parts.push(
              isEnglish
                ? `Dietary restrictions: ${preferences.dietaryRestrictions.join(", ")}`
                : `食事制限: ${preferences.dietaryRestrictions.join(", ")}`
            );
          }
          if (parts.length === 0) return "";
          return isEnglish
            ? `\n\n[Preferences]\n${parts.join("\n")}`
            : `\n\n【条件】\n${parts.join("\n")}`;
        })()
      : "";

    // 複数のレシピを一度に生成するプロンプト（重複削除・例短縮で入力トークン削減）
    const prompt = isEnglish
      ? `Using the following ingredients, propose **${recipeCount} different recipes**.${categoryInstruction}${preferencesInstruction}

[Available Ingredients] (ordered by earlier expiry; prioritize top items)
${ingredients.join(", ")}

[Important]
- All ${recipeCount} must be clearly different in genre, method, and main ingredient. Avoid variations of the same dish.
- Prioritize common and tasty recipes; avoid odd combinations.
- Variations: 1st = quick (15-20 min), 2nd = classic main (20-30 min)${
    recipeCount >= 3 ? ", 3rd = elaborate/arranged (30-40 min)" : ""
  }.

[Amounts & Steps (Required)]
- "amount" in ingredients must be concrete: 1 tbsp, 1/2 onion, 100 g, etc. Avoid only "to taste".
- Each step must include amounts when mentioning ingredients, plus heat level, time, visual cues, and tips.

[Output JSON]
{
  "recipes": [
    {
      "title": "Appealing recipe name",
      "description": "Key features and taste points (2-3 lines)",
      "time": minutes,
      "servings": number,
      "difficulty": "Easy/Normal/Hard",
      "ingredients": [
        {"id": "1", "name": "Ingredient", "amount": "Concrete amount", "optional": false}
      ],
      "steps": [
        {"id": "1", "description": "Detailed step with amounts, heat, time, visual cues.", "time": minutes, "tip": "Tips or cautions"}
      ],
      "tips": ["2-3 tips or substitutions"],
      "category": "Main/Side/Soup/Dessert",
      "tags": ["Tag1", "Tag2"]
    }
  ]
}`
      : `以下の食材を使って、**${recipeCount}つの異なるレシピ**を提案してください。${categoryInstruction}${preferencesInstruction}

【利用可能な食材】（並び順＝賞味期限が近い順。先頭を優先して使う）
${ingredients.join(", ")}

【重要】
- ${recipeCount}つは必ず異なる料理に（ジャンル・調理法・メイン食材を変える）。同じような提案（例：野菜炒め・肉野菜炒め）は禁止。
- 定番で美味しい料理を優先。奇抜な組み合わせは避ける。
- バリエーション: 1つ目=時短（15-20分）、2つ目=定番メイン（20-30分）${
      recipeCount >= 3 ? "、3つ目=手の込んだ/アレンジ（30-40分）" : ""
    }。

【分量・手順の具体性（必須）】
- ingredients の "amount" は必ず具体的に書く：大さじ1、小さじ2、1/2個、100g、1本、2枚 など。「適量」「少々」だけは避け、できるだけ数値で。
- steps の各 "description" で材料を出すときは必ず分量も書く。例：「玉ねぎ1/2個をみじん切りにし、油大さじ1を熱したフライパンで中火にかけ、透明になるまで約3分炒める。醤油大さじ1を加えて味を整える」。分量なしの「玉ねぎを加える」だけは不可。
- 各ステップは2-3文で、火加減（強火/中火/弱火）・時間（約○分）・見た目の変化（透明になるまで、きつね色になるまで）を必ず含める。

【出力JSON形式】
{
  "recipes": [
    {
      "title": "魅力的なレシピ名",
      "description": "特徴・美味しさのポイント（2-3行）",
      "time": 調理時間（分）,
      "servings": 人数（この人数分の材料を必ず計算すること）,
      "difficulty": "簡単/普通/難しい"（調理技術の複雑さで判定：簡単=炒める・茹でるなど基本のみ、普通=焼く・煮るなど中程度、難しい=揚げる・オーブンなど高度）,
      "ingredients": [
        {"id": "1", "name": "材料名", "amount": "大さじ2（約30ml）など具体的に", "optional": false}
      ],
      "steps": [
        {"id": "1", "description": "材料を出すときは必ず分量を書く。火加減・時間・見た目の変化を含む詳細な手順（2-3文）。", "time": 分, "tip": "コツや注意点"}
      ],
      "tips": ["コツや代替・保存など2〜3個"],
      "category": "主菜/副菜/汁物/デザート",
      "tags": ["和食", "時短", "ヘルシー"]
    }
  ]
}`;

    console.log(
      `[OpenAI] レシピ提案API呼び出し開始 - ${recipeCount}件リクエスト, カテゴリー: ${
        category || "指定なし"
      }`
    );
    const apiStartTime = Date.now();

    const response = await openai.chat.completions.create({
      model: env.openai.model,
      messages: [
        {
          role: "system",
          content: isEnglish
            ? `You are a professional chef. Propose **${recipeCount} different**, detailed recipes that beginners can follow.

[Top priority]
- The ${recipeCount} recipes must be clearly different in genre, method, and main ingredient.
- Good: Tomato & Egg Stir-fry / Vegetable Miso Soup / Ginger Pork. Bad: Vegetable stir-fry variations.
${
  category
    ? `- Prioritize recipes suitable for ${category}.`
    : ""
}
${
  preferences?.time
    ? `- Cooking time must be within ${preferences.time} minutes.`
    : ""
}

[Rules]
- Prioritize common, tasty recipes and use early-listed ingredients (near expiry) as mains.
- Amounts must scale to servings; avoid inconsistencies.
- Amounts must be concrete, and steps must include amounts, heat level, time, visual cues, tips, and substitutions.
- Difficulty must be one of Easy/Normal/Hard based on technique complexity.`
            : `あなたはプロの料理人です。初心者でも失敗しない、**${recipeCount}つの異なる**具体的で詳細なレシピを提案してください。

【最優先】
- ${recipeCount}つは必ず異なる料理に（ジャンル・調理法・メイン食材・タイプを変える）。
- 良い例: トマトと卵の炒め物 / 野菜味噌汁 / 豚肉の生姜焼き。悪い例: 野菜炒め / 肉野菜炒め / 中華風野菜炒め。
${
  category
    ? `- **${category}に適したレシピを優先的に提案**してください。${category}にふさわしい料理、${category}として食べたい料理を中心に考えてください。`
    : ""
}
${
  preferences?.time
    ? `- **調理時間は${preferences.time}分以内**に収まるレシピを提案してください。`
    : ""
}

【原則】
- 一般的で美味しい定番料理を優先。リスト先頭の食材（賞味期限が近い順で渡されている）をメインに使う。
- **servings（人数）で指定した人数分の材料を必ず計算**：2人分なら「玉ねぎ1個」、4人分なら「玉ねぎ2個」のように、人数に比例して分量を調整。1人前と書いてあるのに実際は3人前分の材料になっている、などの不整合は絶対に避ける。
- 材料の amount は具体的な分量必須（大さじ1、1/2個、100g など。「適量」のみは不可）。作り方の各ステップで材料を出すときも必ず分量を書く（例：玉ねぎ1/2個、醤油大さじ1）。各ステップは火加減・時間・見た目の変化を入れ、コツ・代替材料も書く。
- **難易度の判定基準（調理技術の複雑さ）**：
  - 「簡単」: 炒める、茹でる、和えるなど基本的な調理法のみ
  - 「普通」: 焼く、煮る、蒸すなど中程度の調理技術が必要
  - 「難しい」: 揚げる、オーブンを使う、温度管理が重要など高度な調理技術が必要`,
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      response_format: { type: "json_object" },
      temperature: 0.7, // 速度とクリエイティビティのバランス
      // 以前 2/3 件で 2000/2800 に下げたところ体感で遅くなったため一旦 4000 に戻す。短縮したい場合は 2400/2800 で再試行可。
      max_tokens: 4000,
    });

    const apiElapsedTime = Date.now() - apiStartTime;
    const usage = response.usage;
    console.log(
      `[OpenAI] API呼び出し完了 - 処理時間: ${apiElapsedTime}ms (${(
        apiElapsedTime / 1000
      ).toFixed(1)}秒), 出力トークン: ${usage?.completion_tokens ?? "-"}`
    );

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("OpenAI APIからのレスポンスが空です");
    }

    const data = JSON.parse(content);
    const recipes = data.recipes || [];

    console.log(`[OpenAI] ${recipes.length}件のレシピを生成しました`);

    return recipes.map((recipeData: any) => ({
      id: "",
      ...recipeData,
      aiGenerated: true,
      viewCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));
  } catch (error: any) {
    throw new ExternalAPIError(
      `レシピ提案に失敗しました: ${error.message}`,
      error
    );
  }
}
