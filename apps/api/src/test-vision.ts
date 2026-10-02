/**
 * OpenAI Vision API テストスクリプト
 * 食材認識の精度を確認
 */

import dotenv from "dotenv";
import * as fs from "fs";
import OpenAI from "openai";
import * as path from "path";

// 環境変数を読み込み
dotenv.config();

// OpenAI クライアントを初期化
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

/**
 * 画像をBase64に変換
 */
function imageToBase64(imagePath: string): string {
  const imageBuffer = fs.readFileSync(imagePath);
  return imageBuffer.toString("base64");
}

/**
 * 食材を認識
 */
async function recognizeIngredients(imagePath: string) {
  console.log("🔍 画像を分析中...");
  console.log(`📁 ファイル: ${imagePath}`);

  // 画像をBase64に変換
  const base64Image = imageToBase64(imagePath);
  const ext = path.extname(imagePath).toLowerCase();
  const mimeType = ext === ".png" ? "image/png" : "image/jpeg";

  const startTime = Date.now();

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // 最新の視覚モデル
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `この画像に写っている食材を認識してください。

以下の情報をJSON配列形式で返してください：
- name: 食材名（日本語）
- quantity: 数量（目視で判断できる範囲で）
- category: カテゴリー（野菜、果物、肉類、魚類、乳製品、調味料、その他）
- freshness: 鮮度（新鮮、普通、やや古い、のいずれか）
- confidence: 認識の確信度（high, medium, low）

例：
[
  {
    "name": "トマト",
    "quantity": "3個",
    "category": "野菜",
    "freshness": "新鮮",
    "confidence": "high"
  }
]

JSON形式のみで返答してください（説明文は不要）。`,
            },
            {
              type: "image_url",
              image_url: {
                url: `data:${mimeType};base64,${base64Image}`,
              },
            },
          ],
        },
      ],
      max_tokens: 1000,
    });

    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);

    console.log(`⏱️  処理時間: ${duration}秒`);
    console.log(`\n📊 結果:\n`);

    const content = response.choices[0]?.message?.content || "";

    // JSONを抽出（```json ``` で囲まれている場合に対応）
    const jsonMatch =
      content.match(/```json\s*([\s\S]*?)\s*```/) ||
      content.match(/\[[\s\S]*\]/);

    if (jsonMatch) {
      const jsonStr = jsonMatch[1] || jsonMatch[0];
      const ingredients = JSON.parse(jsonStr);

      console.log(JSON.stringify(ingredients, null, 2));
      console.log(`\n✅ 認識された食材数: ${ingredients.length}`);

      // 統計情報
      const highConfidence = ingredients.filter(
        (i: any) => i.confidence === "high"
      ).length;
      const mediumConfidence = ingredients.filter(
        (i: any) => i.confidence === "medium"
      ).length;
      const lowConfidence = ingredients.filter(
        (i: any) => i.confidence === "low"
      ).length;

      console.log("\n📈 確信度の分布:");
      console.log(`  高: ${highConfidence}個`);
      console.log(`  中: ${mediumConfidence}個`);
      console.log(`  低: ${lowConfidence}個`);

      return ingredients;
    } else {
      console.log("生のレスポンス:");
      console.log(content);
      throw new Error("JSON形式のレスポンスが得られませんでした");
    }
  } catch (error: any) {
    console.error("❌ エラー:", error.message);
    throw error;
  }
}

/**
 * test-imagesディレクトリから全画像を取得
 */
function getImageFiles(directory: string): string[] {
  if (!fs.existsSync(directory)) {
    return [];
  }

  const files = fs.readdirSync(directory);
  const imageExtensions = [".jpg", ".jpeg", ".png", ".gif", ".webp"];

  return files
    .filter((file) => {
      const ext = path.extname(file).toLowerCase();
      return imageExtensions.includes(ext);
    })
    .map((file) => path.join(directory, file));
}

/**
 * メイン実行
 */
async function main() {
  console.log("🚀 OpenAI Vision API 食材認識テスト\n");

  if (!process.env.OPENAI_API_KEY) {
    console.error("❌ OPENAI_API_KEY が設定されていません");
    console.error("   .env ファイルに OPENAI_API_KEY を設定してください");
    process.exit(1);
  }

  // コマンドライン引数から画像パスを取得
  const imagePath = process.argv[2];

  let imagePaths: string[] = [];

  if (imagePath) {
    // 特定の画像が指定された場合
    if (!fs.existsSync(imagePath)) {
      console.error(`❌ 画像が見つかりません: ${imagePath}`);
      process.exit(1);
    }
    imagePaths = [imagePath];
  } else {
    // 引数がない場合、test-imagesディレクトリの全画像を処理
    const testImagesDir = "./test-images";
    imagePaths = getImageFiles(testImagesDir);

    if (imagePaths.length === 0) {
      console.error(`❌ ${testImagesDir} に画像が見つかりません`);
      console.error("\n画像を配置してください：");
      console.error(`  ${testImagesDir}/fridge.jpg`);
      console.error(`  ${testImagesDir}/vegetables.png`);
      console.error("\nまたは、画像パスを指定してください：");
      console.error("  npm run test-vision <画像パス>");
      process.exit(1);
    }

    console.log(`📂 ${imagePaths.length}個の画像を検出しました\n`);
  }

  // 全体の統計情報
  let totalIngredients = 0;
  let totalHighConfidence = 0;
  let totalMediumConfidence = 0;
  let totalLowConfidence = 0;
  let totalTime = 0;

  // 各画像を処理
  for (let i = 0; i < imagePaths.length; i++) {
    const currentPath = imagePaths[i];
    console.log(`\n${"=".repeat(60)}`);
    console.log(`📸 画像 ${i + 1}/${imagePaths.length}`);
    console.log(`${"=".repeat(60)}\n`);

    try {
      const startTime = Date.now();
      const ingredients = await recognizeIngredients(currentPath);
      const endTime = Date.now();
      const duration = (endTime - startTime) / 1000;

      totalIngredients += ingredients.length;
      totalHighConfidence += ingredients.filter(
        (item: any) => item.confidence === "high"
      ).length;
      totalMediumConfidence += ingredients.filter(
        (item: any) => item.confidence === "medium"
      ).length;
      totalLowConfidence += ingredients.filter(
        (item: any) => item.confidence === "low"
      ).length;
      totalTime += duration;

      // 次の画像まで少し待機（レート制限対策）
      if (i < imagePaths.length - 1) {
        console.log("\n⏳ 次の画像を処理中...");
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    } catch (error: any) {
      console.error(`\n❌ エラー: ${error.message}`);
      console.log("\n⏭️  次の画像に進みます...");
    }
  }

  // 全体のサマリー
  if (imagePaths.length > 1) {
    console.log(`\n${"=".repeat(60)}`);
    console.log("📊 全体のサマリー");
    console.log(`${"=".repeat(60)}\n`);
    console.log(`📸 処理した画像数: ${imagePaths.length}個`);
    console.log(`🥗 認識された食材総数: ${totalIngredients}個`);
    console.log(`⏱️  合計処理時間: ${totalTime.toFixed(2)}秒`);
    console.log(
      `⚡️ 平均処理時間: ${(totalTime / imagePaths.length).toFixed(2)}秒/画像`
    );
    console.log("\n📈 確信度の分布（全体）:");
    console.log(`  高: ${totalHighConfidence}個`);
    console.log(`  中: ${totalMediumConfidence}個`);
    console.log(`  低: ${totalLowConfidence}個`);
    console.log(`\n✅ テスト完了！`);
  }
}

// 実行
main().catch(console.error);
