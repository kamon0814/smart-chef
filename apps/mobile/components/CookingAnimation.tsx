/**
 * Cooking Animation Component
 * AIレシピ生成中のアニメーション（プログレスバー付き）
 */

import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocale } from "@/hooks/useLocale";
import { t } from "@/i18n";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Text, TouchableOpacity, View } from "react-native";
import { useColorScheme } from "../hooks/use-color-scheme";

interface CookingAnimationProps {
  visible: boolean;
  showProgress?: boolean;
  isPremium?: boolean;
  completeToken?: number;
}

type CookingQuiz = {
  question: string;
  options: string[];
  answerIndex: number;
  explanation?: string;
};

function shuffleQuiz(quiz: CookingQuiz): CookingQuiz {
  const options = [...quiz.options];
  const correctOption = options[quiz.answerIndex];
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  const newAnswerIndex = Math.max(0, options.indexOf(correctOption));
  return { ...quiz, options, answerIndex: newAnswerIndex };
}

const QUIZ_BANK: Record<"ja" | "en", CookingQuiz[]> = {
  ja: [
    {
      question: "半熟卵の黄身がとろっとしやすい温度帯は？",
      options: ["65〜70℃", "70〜75℃", "80〜85℃"],
      answerIndex: 0,
      explanation: "黄身は65℃前後から固まり始めます。",
    },
    {
      question: "ご飯をふっくら炊く基本のコツは？",
      options: ["炊く前に30分浸水", "強火でずっと炊く", "水を多めに入れる"],
      answerIndex: 0,
      explanation: "浸水で芯残りを防げます。",
    },
    {
      question: "肉を焼く前に常温に戻すメリットは？",
      options: ["火の通りが均一", "塩分が増える", "焦げやすくなる"],
      answerIndex: 0,
      explanation: "中心まで均一に火が通ります。",
    },
    {
      question: "野菜炒めで水っぽくしないコツは？",
      options: ["強火で短時間", "最初からフタ", "油を少なめ"],
      answerIndex: 0,
      explanation: "強火で一気に炒めると水分が飛びます。",
    },
    {
      question: "味噌汁の味噌を入れるタイミングは？",
      options: ["火を止める直前", "最初に入れる", "沸騰させる"],
      answerIndex: 0,
      explanation: "沸騰させると香りが飛びます。",
    },
    {
      question: "パスタの茹で汁をソースに加える理由は？",
      options: ["とろみがつく", "辛くなる", "色が濃くなる"],
      answerIndex: 0,
      explanation: "でんぷんでソースが乳化します。",
    },
    {
      question: "魚の臭みを抑える基本は？",
      options: ["塩を振って水分を出す", "水に長く浸す", "砂糖をかける"],
      answerIndex: 0,
      explanation: "塩で水分と臭みが抜けます。",
    },
    {
      question: "煮物で味をしみ込ませるコツは？",
      options: ["冷める過程で味が入る", "ずっと強火", "砂糖だけ先に入れる"],
      answerIndex: 0,
      explanation: "冷めるときに味がしみます。",
    },
    {
      question: "揚げ物の衣をサクッとさせるには？",
      options: ["冷水で衣を作る", "混ぜすぎる", "厚くつける"],
      answerIndex: 0,
      explanation: "グルテンを抑えて軽くなります。",
    },
    {
      question: "野菜の色を鮮やかに保つ茹で方は？",
      options: ["沸騰した湯で短時間", "水からゆっくり", "フタをして長時間"],
      answerIndex: 0,
      explanation: "短時間で色止めができます。",
    },
    {
      question: "ご飯を冷凍するベストタイミングは？",
      options: ["粗熱が取れたらすぐ", "完全に冷めてから", "翌日"],
      answerIndex: 0,
      explanation: "粗熱が取れたら早めに冷凍が◎。",
    },
    {
      question: "刺身の保存で大切なのは？",
      options: ["低温と乾燥を防ぐ", "常温で置く", "水に浸す"],
      answerIndex: 0,
      explanation: "低温を保ち、乾燥とドリップを防ぐのが基本です。",
    },
    {
      question: "野菜スープの味を深くするコツは？",
      options: ["炒めてから煮る", "水だけで煮る", "砂糖を足す"],
      answerIndex: 0,
      explanation: "炒めると香りと旨みが増します。",
    },
    {
      question: "鶏むね肉をしっとりさせるコツは？",
      options: ["低温で加熱", "強火で一気に", "長時間煮る"],
      answerIndex: 0,
      explanation: "低温調理で水分が保てます。",
    },
    {
      question: "炒め物で香りを立たせたい時は？",
      options: ["油に香味野菜を入れる", "最後に水を入れる", "弱火で長く"],
      answerIndex: 0,
      explanation: "油に香りを移すのが基本です。",
    },
    {
      question: "煮込みでアクを取るタイミングは？",
      options: ["沸き始めに", "最後にまとめて", "取らない"],
      answerIndex: 0,
      explanation: "沸き始めが最も取りやすいです。",
    },
    {
      question: "サラダの水切りで味が良くなる理由は？",
      options: ["ドレッシングが絡む", "塩味が増える", "甘くなる"],
      answerIndex: 0,
      explanation: "水っぽさを防ぎます。",
    },
    {
      question: "片栗粉でとろみを付けるコツは？",
      options: ["一度火を止めてから", "強火のまま", "直接粉を入れる"],
      answerIndex: 0,
      explanation: "ダマを防げます。",
    },
    {
      question: "フライパンで肉を焼く前にすべきことは？",
      options: ["水分を拭く", "水をかける", "砂糖をまぶす"],
      answerIndex: 0,
      explanation: "水分を拭くと焼き色がつきます。",
    },
    {
      question: "パスタがくっつく原因は？",
      options: ["茹で上げ後の放置", "油が多い", "塩が多い"],
      answerIndex: 0,
      explanation: "すぐにソースへ絡めましょう。",
    },
    {
      question: "生野菜をシャキッと戻すには？",
      options: ["冷水に浸す", "電子レンジ", "常温放置"],
      answerIndex: 0,
      explanation: "冷水でパリッとします。",
    },
    {
      question: "だしを取る時、煮立たせない理由は？",
      options: ["濁りや雑味が出る", "塩分が増える", "香りが強くなる"],
      answerIndex: 0,
      explanation: "強く沸騰させると濁りや雑味が出やすいです。",
    },
    {
      question: "唐揚げを二度揚げする目的は？",
      options: ["外側をカリッと", "中を生にする", "油を増やす"],
      answerIndex: 0,
      explanation: "衣をカリッと仕上げます。",
    },
    {
      question: "炒飯がダマになりやすい原因は？",
      options: ["一度に炒める量が多い", "塩が少ない", "香味油を使う"],
      answerIndex: 0,
      explanation: "少量ずつ炒めるとほぐれやすくなります。",
    },
    {
      question: "味付けの順番で一般的なのは？",
      options: ["砂糖→塩→酢→醤油→味噌", "塩→砂糖→味噌", "醤油→酢→砂糖"],
      answerIndex: 0,
      explanation: "さしすせそが基本です。",
    },
    {
      question: "玉ねぎのみじん切りが辛い時は？",
      options: ["水にさらす", "冷凍する", "油で洗う"],
      answerIndex: 0,
      explanation: "辛味成分を洗い流します。",
    },
    {
      question: "おにぎりのご飯がベタつく原因は？",
      options: ["握りすぎ", "塩が多い", "海苔が厚い"],
      answerIndex: 0,
      explanation: "握りすぎはベタつきます。",
    },
    {
      question: "スープの塩分を足し過ぎた時は？",
      options: ["水で薄める", "砂糖を入れる", "火を止める"],
      answerIndex: 0,
      explanation: "少しずつ調整します。",
    },
    {
      question: "炒め物のシャキシャキ感を保つには？",
      options: ["加熱時間を短く", "フタをする", "弱火で長く"],
      answerIndex: 0,
      explanation: "短時間で仕上げます。",
    },
    {
      question: "天ぷらの油の適温目安は？",
      options: ["170〜180℃", "120〜130℃", "200〜210℃"],
      answerIndex: 0,
      explanation: "衣がサクッと仕上がります。",
    },
    {
      question: "豆腐を崩さず煮るコツは？",
      options: ["一度湯通しする", "強火で煮る", "混ぜ続ける"],
      answerIndex: 0,
      explanation: "表面が締まります。",
    },
    {
      question: "煮物の味が薄い時は？",
      options: ["煮詰める", "水を足す", "氷を入れる"],
      answerIndex: 0,
      explanation: "煮詰めて濃くします。",
    },
    {
      question: "魚を焼く前の下処理は？",
      options: ["水分を拭く", "水に浸す", "砂糖をふる"],
      answerIndex: 0,
      explanation: "焼きムラを防ぎます。",
    },
    {
      question: "野菜のアクが気になる時は？",
      options: ["下茹でする", "冷凍する", "油で揚げる"],
      answerIndex: 0,
      explanation: "アク抜きになります。",
    },
    {
      question: "シチューのとろみが足りない時は？",
      options: ["煮詰める", "氷を入れる", "水を足す"],
      answerIndex: 0,
      explanation: "水分を飛ばします。",
    },
    {
      question: "味見のタイミングで正しいのは？",
      options: ["仕上げ直前に確認", "最初だけ", "加熱中ずっとしない"],
      answerIndex: 0,
      explanation: "仕上げで調整します。",
    },
    {
      question: "茹で卵の殻がむきやすいのは？",
      options: ["冷水に取る", "温かいまま", "放置"],
      answerIndex: 0,
      explanation: "冷水で殻がはがれやすいです。",
    },
    {
      question: "野菜炒めの油はいつ入れる？",
      options: ["フライパンを温めてから", "冷たいまま", "最後に"],
      answerIndex: 0,
      explanation: "温めてから入れます。",
    },
    {
      question: "焼き魚で皮がはがれる原因は？",
      options: ["水分が多い", "塩が多い", "火が弱い"],
      answerIndex: 0,
      explanation: "水分を拭いて焼きます。",
    },
    {
      question: "サンドイッチがべちゃつくのを防ぐには？",
      options: ["水分の多い具は挟まない", "パンを蒸す", "冷蔵庫で放置"],
      answerIndex: 0,
      explanation: "水分対策が重要です。",
    },
    {
      question: "煮込みの途中で塩を入れすぎると？",
      options: ["濃くなりすぎる", "甘くなる", "酸っぱくなる"],
      answerIndex: 0,
      explanation: "後から調整が難しくなります。",
    },
    {
      question: "カレーのコクを出す簡単な方法は？",
      options: ["飴色玉ねぎ", "水だけ", "砂糖だけ"],
      answerIndex: 0,
      explanation: "炒めた玉ねぎが効果的です。",
    },
    {
      question: "卵焼きをふわっとさせるコツは？",
      options: ["だしを入れる", "強火のみ", "水を入れない"],
      answerIndex: 0,
      explanation: "だしでふんわりします。",
    },
    {
      question: "生姜焼きで肉が硬くなる原因は？",
      options: ["焼きすぎ", "水分が多い", "砂糖が少ない"],
      answerIndex: 0,
      explanation: "焼きすぎに注意します。",
    },
    {
      question: "味付けが薄い時の調整は？",
      options: ["少しずつ足す", "一気に足す", "足さない"],
      answerIndex: 0,
      explanation: "少しずつが基本です。",
    },
    {
      question: "パスタのアルデンテはどんな状態？",
      options: ["中心に少し芯が残る", "完全に柔らかい", "硬すぎる"],
      answerIndex: 0,
      explanation: "中心に少し芯が残る状態です。",
    },
    {
      question: "煮物の味を安定させるには？",
      options: ["計量する", "目分量だけ", "運任せ"],
      answerIndex: 0,
      explanation: "計量が安定します。",
    },
    {
      question: "パン粉をサクサクにするには？",
      options: ["油を十分に温める", "低温で揚げる", "長時間揚げる"],
      answerIndex: 0,
      explanation: "適温が大切です。",
    },
    {
      question: "にんにくの焦げを防ぐには？",
      options: ["弱火でゆっくり", "強火で一気に", "水を足す"],
      answerIndex: 0,
      explanation: "焦げやすいので弱火が基本。",
    },
    {
      question: "スープの油が多い時は？",
      options: ["キッチンペーパーで取る", "かき混ぜる", "火を止めない"],
      answerIndex: 0,
      explanation: "表面の油を取ります。",
    },
    {
      question: "煮込みハンバーグを割れにくくするには？",
      options: ["空気を抜いて成形", "練らない", "水分を多く"],
      answerIndex: 0,
      explanation: "空気抜きがポイントです。",
    },
    {
      question: "野菜の切り方で火の通りが変わる理由は？",
      options: ["表面積が変わる", "色が変わる", "味が消える"],
      answerIndex: 0,
      explanation: "表面積が大きいほど早く火が通ります。",
    },
    {
      question: "料理の「乳化」とは？",
      options: ["油と水が混ざる", "塩が溶ける", "砂糖が焦げる"],
      answerIndex: 0,
      explanation: "ソースがなめらかになります。",
    },
    {
      question: "焼き鳥の塩を振るタイミングは？",
      options: ["焼く直前", "焼き終わり後", "最初から多め"],
      answerIndex: 0,
      explanation: "焼く直前が基本です。",
    },
    {
      question: "トマトの酸味を和らげるには？",
      options: ["砂糖を少量", "酢を足す", "水を足す"],
      answerIndex: 0,
      explanation: "少量の砂糖でまろやかに。",
    },
  ],
  en: [
    {
      question: "For soft‑boiled eggs, what temperature range is typical?",
      options: ["60–65°C", "70–75°C", "80–85°C"],
      answerIndex: 0,
      explanation: "The yolk turns runny around 60–65°C.",
    },
    {
      question: "Best basic tip for fluffy rice?",
      options: ["Soak for 30 minutes", "Cook on high the whole time", "Add extra water"],
      answerIndex: 0,
      explanation: "Soaking prevents undercooked centers.",
    },
    {
      question: "Why bring meat to room temp before searing?",
      options: ["More even cooking", "More saltiness", "Easier burning"],
      answerIndex: 0,
      explanation: "It helps the center cook evenly.",
    },
    {
      question: "How to keep stir‑fried veggies from getting watery?",
      options: ["High heat, quick cook", "Cover with a lid", "Use very little oil"],
      answerIndex: 0,
      explanation: "High heat drives off moisture quickly.",
    },
    {
      question: "When should you add miso to miso soup?",
      options: ["Right before turning off heat", "At the beginning", "Boil it hard"],
      answerIndex: 0,
      explanation: "Boiling reduces aroma and flavor.",
    },
    {
      question: "Why add pasta water to sauce?",
      options: ["It thickens and emulsifies", "It makes it spicy", "It darkens color"],
      answerIndex: 0,
      explanation: "Starch helps the sauce emulsify.",
    },
    {
      question: "Basic way to reduce fishy odor?",
      options: ["Salt and drain moisture", "Soak long in water", "Coat with sugar"],
      answerIndex: 0,
      explanation: "Salting draws out odor‑causing moisture.",
    },
    {
      question: "How do you get flavors to soak into simmered dishes?",
      options: ["Flavor penetrates as it cools", "Keep high heat", "Add only sugar first"],
      answerIndex: 0,
      explanation: "Flavor penetrates as it cools.",
    },
    {
      question: "How to keep fried batter crisp?",
      options: ["Use cold water batter", "Overmix the batter", "Make it very thick"],
      answerIndex: 0,
      explanation: "Cold batter reduces gluten formation.",
    },
    {
      question: "Best way to keep veggies bright when boiling?",
      options: ["Blanch briefly in boiling water", "Start in cold water", "Cover and boil long"],
      answerIndex: 0,
      explanation: "Short boil preserves color.",
    },
    {
      question: "Best timing to freeze cooked rice?",
      options: ["Right after cooking", "After fully cooling", "The next day"],
      answerIndex: 0,
      explanation: "Freeze while still warm (after steam settles).",
    },
    {
      question: "Key point for storing sashimi?",
      options: ["Keep cold and prevent drying", "Leave at room temp", "Soak in water"],
      answerIndex: 0,
      explanation: "Low temperature and moisture control are crucial.",
    },
    {
      question: "How to deepen flavor in vegetable soup?",
      options: ["Saute before simmering", "Boil in plain water", "Add sugar"],
      answerIndex: 0,
      explanation: "Saute builds aroma and depth.",
    },
    {
      question: "Best tip for juicy chicken breast?",
      options: ["Cook gently at low temp", "High heat fast", "Boil long"],
      answerIndex: 0,
      explanation: "Low temp keeps moisture.",
    },
    {
      question: "How to boost aroma in stir-fries?",
      options: ["Infuse oil with aromatics", "Add water at the end", "Low heat long"],
      answerIndex: 0,
      explanation: "Bloom aromatics in oil first.",
    },
    {
      question: "When to skim scum in simmering?",
      options: ["As it starts to boil", "At the very end", "Never"],
      answerIndex: 0,
      explanation: "Early skimming keeps broth clear.",
    },
    {
      question: "Why spin-dry salad greens?",
      options: ["Dressing coats better", "More saltiness", "Sweeter taste"],
      answerIndex: 0,
      explanation: "Less water = better coating.",
    },
    {
      question: "Best way to thicken with starch?",
      options: ["Turn off heat first", "High heat the whole time", "Add dry powder directly"],
      answerIndex: 0,
      explanation: "Prevents lumps.",
    },
    {
      question: "Before searing meat, you should…",
      options: ["Pat dry", "Rinse with water", "Coat with sugar"],
      answerIndex: 0,
      explanation: "Dry surface browns better.",
    },
    {
      question: "Why does pasta stick together?",
      options: ["Letting it sit after draining", "Too much oil", "Too much salt"],
      answerIndex: 0,
      explanation: "Toss immediately with sauce.",
    },
    {
      question: "How to revive limp salad greens?",
      options: ["Soak in cold water", "Microwave", "Leave at room temp"],
      answerIndex: 0,
      explanation: "Cold water crisps them.",
    },
    {
      question: "Why avoid boiling dashi hard?",
      options: ["It gets cloudy and bitter", "It becomes salty", "It gets sweeter"],
      answerIndex: 0,
      explanation: "Gentle heat keeps it clear.",
    },
    {
      question: "Why double-fry karaage?",
      options: ["Crisper exterior", "Undercooked center", "More oil absorption"],
      answerIndex: 0,
      explanation: "Second fry crisps the skin.",
    },
    {
      question: "Why does fried rice get clumpy?",
      options: ["Cooking too much at once", "Too little salt", "Using aromatic oil"],
      answerIndex: 0,
      explanation: "Cook in smaller batches for better separation.",
    },
    {
      question: "Proper order of seasonings (JP cooking)?",
      options: ["Sugar → salt → vinegar → soy → miso", "Salt → sugar → miso", "Soy → vinegar → sugar"],
      answerIndex: 0,
      explanation: "The classic order is ‘sa-shi-su-se-so’.",
    },
    {
      question: "How to reduce onion bite for salads?",
      options: ["Soak in water", "Freeze it", "Rinse with oil"],
      answerIndex: 0,
      explanation: "Soaking removes harshness.",
    },
    {
      question: "Why is onigiri rice sticky?",
      options: ["Over-pressing", "Too much salt", "Thick seaweed"],
      answerIndex: 0,
      explanation: "Over-pressing makes it gummy.",
    },
    {
      question: "If soup is too salty…",
      options: ["Dilute with water/stock", "Add sugar only", "Keep boiling"],
      answerIndex: 0,
      explanation: "Dilute and re-balance.",
    },
    {
      question: "How to keep veggies crisp in stir-fry?",
      options: ["Short cooking time", "Cover with lid", "Low heat long"],
      answerIndex: 0,
      explanation: "Quick cooking keeps crunch.",
    },
    {
      question: "Ideal temp for tempura oil?",
      options: ["170–180°C", "120–130°C", "200–210°C"],
      answerIndex: 0,
      explanation: "Crisp at 170–180°C.",
    },
    {
      question: "How to keep tofu from breaking when simmering?",
      options: ["Blanch first", "Boil hard", "Stir constantly"],
      answerIndex: 0,
      explanation: "Blanching firms the surface.",
    },
    {
      question: "If nimono tastes weak…",
      options: ["Reduce the liquid", "Add water", "Add ice"],
      answerIndex: 0,
      explanation: "Reducing intensifies flavor.",
    },
    {
      question: "Before grilling fish, you should…",
      options: ["Pat dry", "Soak in water", "Coat with sugar"],
      answerIndex: 0,
      explanation: "Dry skin browns better.",
    },
    {
      question: "How to reduce vegetable bitterness?",
      options: ["Blanch briefly", "Freeze first", "Deep-fry only"],
      answerIndex: 0,
      explanation: "Blanching helps remove bitterness.",
    },
    {
      question: "If stew is not thick enough…",
      options: ["Reduce it", "Add ice", "Add water"],
      answerIndex: 0,
      explanation: "Less liquid = thicker.",
    },
    {
      question: "Best time to adjust seasoning?",
      options: ["Near the end", "Only at the start", "Never adjust"],
      answerIndex: 0,
      explanation: "Final adjustment is key.",
    },
    {
      question: "How to peel boiled eggs easily?",
      options: ["Shock in cold water", "Peel while hot", "Leave to cool slowly"],
      answerIndex: 0,
      explanation: "Cold shock loosens the shell.",
    },
    {
      question: "When to add oil for stir-fry?",
      options: ["After pan is hot", "Before heating", "At the very end"],
      answerIndex: 0,
      explanation: "Hot pan prevents sticking.",
    },
    {
      question: "Why does grilled fish skin stick?",
      options: ["Surface is wet", "Too much salt", "Weak heat"],
      answerIndex: 0,
      explanation: "Dry the surface first.",
    },
    {
      question: "How to prevent soggy sandwiches?",
      options: ["Avoid wet fillings", "Steam the bread", "Chill overnight"],
      answerIndex: 0,
      explanation: "Moisture control helps.",
    },
    {
      question: "Adding salt too early in stew causes…",
      options: ["Over‑salting", "Sweetness", "Sourness"],
      answerIndex: 0,
      explanation: "Hard to adjust later.",
    },
    {
      question: "Easy way to add richness to curry?",
      options: ["Deeply sauteed onions", "Water only", "Sugar only"],
      answerIndex: 0,
      explanation: "Caramelized onions add depth.",
    },
    {
      question: "How to make tamagoyaki fluffy?",
      options: ["Add dashi", "Use only high heat", "Add no liquid"],
      answerIndex: 0,
      explanation: "Dashi makes it tender.",
    },
    {
      question: "Why is ginger pork tough?",
      options: ["Overcooked", "Too much water", "Too little sugar"],
      answerIndex: 0,
      explanation: "Overcooking dries it out.",
    },
    {
      question: "If seasoning is weak…",
      options: ["Adjust little by little", "Add a lot at once", "Don’t adjust"],
      answerIndex: 0,
      explanation: "Small adjustments are safer.",
    },
    {
      question: "Al dente pasta means…",
      options: ["Slight bite in the center", "Completely soft", "Hard uncooked"],
      answerIndex: 0,
      explanation: "A slight core remains.",
    },
    {
      question: "How to stabilize nimono flavor?",
      options: ["Measure seasonings", "Only eyeball", "Guess randomly"],
      answerIndex: 0,
      explanation: "Measuring keeps consistency.",
    },
    {
      question: "How to keep breadcrumbs crisp?",
      options: ["Heat oil properly", "Fry at low temp", "Fry too long"],
      answerIndex: 0,
      explanation: "Proper temp prevents sogginess.",
    },
    {
      question: "How to prevent garlic from burning?",
      options: ["Low heat and patience", "High heat quickly", "Add water"],
      answerIndex: 0,
      explanation: "Garlic burns fast on high heat.",
    },
    {
      question: "If soup has too much oil…",
      options: ["Skim with a paper towel", "Stir harder", "Keep boiling"],
      answerIndex: 0,
      explanation: "Skimming removes surface oil.",
    },
    {
      question: "How to keep hamburgers from cracking?",
      options: ["Press out air pockets", "Do not mix at all", "Add extra water"],
      answerIndex: 0,
      explanation: "Remove air for cohesion.",
    },
    {
      question: "Why does cutting size matter for cooking?",
      options: ["Surface area affects heat", "Changes color only", "Removes flavor"],
      answerIndex: 0,
      explanation: "More surface = faster cooking.",
    },
    {
      question: "What is “emulsification” in cooking?",
      options: ["Oil and water combine", "Salt dissolves", "Sugar burns"],
      answerIndex: 0,
      explanation: "It makes sauces smooth.",
    },
    {
      question: "When to salt yakitori?",
      options: ["Right before grilling", "After grilling", "Heavy at the start"],
      answerIndex: 0,
      explanation: "Best right before grilling.",
    },
    {
      question: "How to mellow tomato acidity?",
      options: ["Add a pinch of sugar", "Add vinegar", "Add water only"],
      answerIndex: 0,
      explanation: "Sugar balances acidity.",
    },
  ],
};

// 問題候補を所定件数まで埋める。解答位置は出題時に別途シャッフルする。
function expandQuizPool(list: CookingQuiz[], minCount: number) {
  const pool: CookingQuiz[] = [];
  while (pool.length < minCount) {
    pool.push(...list);
  }
  return pool;
}

export default function CookingAnimation({
  visible,
  showProgress = true,
  isPremium = false,
  completeToken = 0,
}: CookingAnimationProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const locale = useLocale();
  const floatAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0.3)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const opacity1 = useRef(new Animated.Value(0.4)).current;
  const opacity2 = useRef(new Animated.Value(0.4)).current;
  const opacity3 = useRef(new Animated.Value(0.4)).current;
  const dotAnim = useRef(new Animated.Value(0)).current;
  const lastCompleteToken = useRef(0);

  const preparingText = t("cookingAnimation.preparing");
  const stepTexts = useMemo(() => {
    void locale;
    const progressSteps = t("cookingAnimation.progressSteps");
    return Array.isArray(progressSteps) ? progressSteps : [];
  }, [locale]);
  const [progressText, setProgressText] = useState(preparingText);
  const [progressDisplay, setProgressDisplay] = useState(0);
  const [quiz, setQuiz] = useState<CookingQuiz | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (visible) {
      // ふわっと浮くアニメーション
      Animated.loop(
        Animated.sequence([
          Animated.timing(floatAnim, {
            toValue: 1,
            duration: 1500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(floatAnim, {
            toValue: 0,
            duration: 1500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ).start();

      // ソフトなパルス
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.08,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 0.98,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ).start();

      // グロー（外側の光）の呼吸
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, {
            toValue: 0.6,
            duration: 1800,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(glowAnim, {
            toValue: 0.25,
            duration: 1800,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ).start();

      // 食材アイコンのウェーブ
      const wave = (opacity: Animated.Value, delay: number) =>
        Animated.loop(
          Animated.sequence([
            Animated.delay(delay),
            Animated.timing(opacity, {
              toValue: 1,
              duration: 600,
              easing: Easing.out(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.timing(opacity, {
              toValue: 0.35,
              duration: 600,
              easing: Easing.in(Easing.ease),
              useNativeDriver: true,
            }),
          ])
        );
      wave(opacity1, 0).start();
      wave(opacity2, 300).start();
      wave(opacity3, 600).start();

      // ドット（...）のアニメーション
      Animated.loop(
        Animated.sequence([
          Animated.timing(dotAnim, {
            toValue: 1,
            duration: 400,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
          Animated.timing(dotAnim, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      ).start();

      // API 完了率は取得できないため、途中までは疑似進捗に留める。完了通知で 100% にする。
      if (showProgress) {
        const defaultTimes = [500, 4000, 9000, 15000, 22000];
        const defaultPercents = [30, 55, 75, 88, 92];
        const steps = stepTexts.length
          ? stepTexts
          : [t("cookingAnimation.generating")];

        steps.forEach((text, index) => {
          const tMs = defaultTimes[index] ?? 500 + index * 8000;
          const p =
            defaultPercents[index] ??
            Math.min(95, Math.round(((index + 1) / steps.length) * 95));
          setTimeout(() => {
            setProgressText(text);
            setProgressDisplay(p);
            Animated.timing(progressAnim, {
              toValue: p / 100,
              duration: 800,
              easing: Easing.out(Easing.ease),
              useNativeDriver: false,
            }).start();
          }, tMs);
        });
      }
    } else {
      progressAnim.setValue(0);
      setProgressDisplay(0);
      setProgressText(preparingText);
      setQuiz(null);
      setSelectedIndex(null);
      setTimedOut(false);
      lastCompleteToken.current = 0;
    }
  }, [
    visible,
    showProgress,
    preparingText,
    stepTexts,
    progressAnim,
    dotAnim,
    floatAnim,
    glowAnim,
    opacity1,
    opacity2,
    opacity3,
    pulseAnim,
  ]);

  useEffect(() => {
    if (!visible) return;
    const baseList = locale === "en" ? QUIZ_BANK.en : QUIZ_BANK.ja;
    const list = expandQuizPool(baseList, 100);
    const pick = list[Math.floor(Math.random() * list.length)];
    setQuiz(shuffleQuiz(pick));
    setSelectedIndex(null);
    setTimedOut(false);
  }, [visible, locale]);

  useEffect(() => {
    if (!visible || !quiz) return;
    if (selectedIndex !== null) return;
    // 疑似進捗が 80% に達しても未回答なら、正解を表示して待ち時間を区切る。
    if (progressDisplay >= 80) {
      setTimedOut(true);
      setSelectedIndex(quiz.answerIndex);
    }
  }, [progressDisplay, quiz, selectedIndex, visible]);

  useEffect(() => {
    if (!visible) return;
    if (!showProgress) return;
    if (completeToken <= 0) return;
    if (completeToken === lastCompleteToken.current) return;
    lastCompleteToken.current = completeToken;
    // 外部から完了通知が来たら100%に合わせる
    setProgressText(t("cookingAnimation.complete"));
    setProgressDisplay(100);
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 300,
      easing: Easing.out(Easing.ease),
      useNativeDriver: false,
    }).start();
  }, [completeToken, progressAnim, showProgress, visible]);

  if (!visible) return null;

  const translateY = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -12],
  });
  const glowOpacity = glowAnim;

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  const dotOpacity = dotAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 1],
  });

  return (
    <View
      className="flex-1 items-center justify-center py-8 px-6"
      style={{ transform: [{ translateY: -20 }] }}
    >
      {/* メインアイコン（グロー・浮遊・パルス） */}
      <View
        className="items-center justify-center mb-5"
        style={{ width: 110, height: 110 }}
      >
        <Animated.View
          style={{
            position: "absolute",
            width: 110,
            height: 110,
            borderRadius: 55,
            backgroundColor: isPremium ? "#f59e0b" : "#2bee7c",
            opacity: glowOpacity,
          }}
        />
        <Animated.View
          style={{
            position: "absolute",
            width: 92,
            height: 92,
            borderRadius: 46,
            backgroundColor: isPremium
              ? isDark
                ? "rgba(251,191,36,0.18)"
                : "rgba(251,191,36,0.25)"
              : isDark
              ? "rgba(45,238,124,0.18)"
              : "rgba(45,238,124,0.25)",
          }}
        />
        <Animated.View
          style={{
            transform: [{ translateY }, { scale: pulseAnim }],
          }}
        >
          <View
            className="w-20 h-20 rounded-full items-center justify-center"
            style={{
              backgroundColor: isDark
                ? "rgba(255,255,255,0.1)"
                : "rgba(255,255,255,0.95)",
              shadowColor: isPremium ? "#fbbf24" : "#2bee7c",
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: isPremium ? 0.6 : 0.5,
              shadowRadius: isPremium ? 16 : 12,
              elevation: isPremium ? 10 : 8,
            }}
          >
            <MaterialCommunityIcons
              name="chef-hat"
              size={40}
              color={isPremium ? "#f59e0b" : "#2bee7c"}
            />
          </View>
        </Animated.View>
      </View>

      {/* 装飾アイコン（よりコンパクトに） */}
      <View className="flex-row gap-6 mb-3">
        <Animated.View style={{ opacity: opacity1 }} className="p-2">
          <MaterialCommunityIcons
            name="carrot"
            size={22}
            color={isPremium ? "#f59e0b" : "#2bee7c"}
          />
        </Animated.View>
        <Animated.View style={{ opacity: opacity2 }} className="p-2">
          <MaterialCommunityIcons
            name="food-apple"
            size={22}
            color={isPremium ? "#f59e0b" : "#2bee7c"}
          />
        </Animated.View>
        <Animated.View style={{ opacity: opacity3 }} className="p-2">
          <MaterialCommunityIcons
            name="fish"
            size={22}
            color={isPremium ? "#f59e0b" : "#2bee7c"}
          />
        </Animated.View>
      </View>

      {/* テキスト */}
      <View className="flex-row items-center justify-center mb-2">
        <Text
          className={`text-2xl font-bold ${
            isDark ? "text-white" : "text-gray-900"
          }`}
        >
          {t("cookingAnimation.title")}
        </Text>
        <Animated.Text
          className={`text-2xl font-bold ${
            isDark ? "text-white" : "text-gray-900"
          }`}
          style={{ opacity: dotOpacity }}
        >
          ...
        </Animated.Text>
      </View>

      {/* プログレスバー */}
      {showProgress && (
        <View className="w-full max-w-sm mb-3">
          <View className="flex-row items-center justify-between mb-2">
            <Text
              className={`text-sm font-medium ${
                isDark ? "text-gray-400" : "text-gray-500"
              }`}
            >
              {progressText}
            </Text>
            <Text
              className={`text-sm font-bold ${
                isPremium
                  ? isDark
                    ? "text-amber-300"
                    : "text-amber-700"
                  : "text-primary"
              }`}
            >
              {progressDisplay}%
            </Text>
          </View>
          <View
            className={`w-full h-2 rounded-full overflow-hidden ${
              isDark ? "bg-white/10" : "bg-gray-200/80"
            }`}
          >
            <Animated.View
              className="h-full rounded-full absolute left-0 top-0"
              style={{
                width: progressWidth,
                backgroundColor: isPremium ? "#f59e0b" : "#2bee7c",
              }}
            />
          </View>
        </View>
      )}

      {quiz && (
        <View
          className={`w-full max-w-sm p-5 rounded-2xl border relative overflow-hidden ${
            isDark ? "bg-white/10 border-white/20" : "bg-white border-gray-200"
          }`}
          style={{
            shadowColor: "#000",
            shadowOpacity: isDark ? 0.15 : 0.08,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 6 },
            elevation: 4,
          }}
        >
          <View
            style={{
              position: "absolute",
              top: -24,
              right: -24,
              width: 90,
              height: 90,
              borderRadius: 45,
              backgroundColor: isDark
                ? "rgba(43,238,124,0.12)"
                : "rgba(43,238,124,0.15)",
            }}
          />
          <View
            style={{
              position: "absolute",
              bottom: -30,
              left: -30,
              width: 110,
              height: 110,
              borderRadius: 55,
              backgroundColor: isDark
                ? "rgba(59,130,246,0.10)"
                : "rgba(59,130,246,0.12)",
            }}
          />
          <View className="flex-row items-center gap-2 mb-3">
            <View
              className={`px-2.5 py-1.5 rounded-full ${
                isDark ? "bg-white/10" : "bg-gray-100"
              }`}
            >
              <Text
                className={`text-sm font-extrabold ${
                  isDark ? "text-primary" : "text-gray-900"
                }`}
              >
                Q
              </Text>
            </View>
            <Text
              className={`text-lg font-extrabold ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {t("cookingQuiz.title")}
            </Text>
          </View>
          <Text
            className={`text-lg font-bold mb-4 ${
              isDark ? "text-white" : "text-gray-900"
            }`}
          >
            {quiz.question}
          </Text>
          <View className="gap-2">
            {quiz.options.map((option, index) => {
              const isSelected = selectedIndex === index;
              const isCorrect = selectedIndex === quiz.answerIndex;
              const showResult = selectedIndex !== null;
              const showCorrect = showResult && index === quiz.answerIndex;
              const showWrong = showResult && isSelected && !isCorrect;
              const optionLabel = ["A", "B", "C", "D"][index] ?? "";
              return (
                <TouchableOpacity
                  key={`${option}-${index}`}
                  disabled={selectedIndex !== null}
                  onPress={() => {
                    setTimedOut(false);
                    setSelectedIndex(index);
                  }}
                  className={`px-4 py-3 rounded-xl border ${
                    showCorrect
                      ? "border-green-400 bg-green-500/15"
                      : showWrong
                      ? "border-rose-400 bg-rose-500/15"
                      : isDark
                      ? "border-white/15 bg-white/10"
                      : "border-gray-200 bg-gray-50"
                  }`}
                >
                  <View className="flex-row items-center gap-3">
                    <View
                      className={`w-7 h-7 rounded-full items-center justify-center ${
                        showCorrect
                          ? "bg-green-500/20"
                          : showWrong
                          ? "bg-rose-500/20"
                          : isDark
                          ? "bg-white/10"
                          : "bg-gray-200/70"
                      }`}
                    >
                      <Text
                        className={`text-xs font-bold ${
                          showCorrect
                            ? isDark
                              ? "text-green-300"
                              : "text-green-700"
                            : showWrong
                            ? isDark
                              ? "text-rose-300"
                              : "text-rose-700"
                            : isDark
                            ? "text-gray-200"
                            : "text-gray-700"
                        }`}
                      >
                        {optionLabel}
                      </Text>
                    </View>
                    <Text
                      className={`text-base font-semibold flex-1 ${
                        showCorrect
                          ? isDark
                            ? "text-green-300"
                            : "text-green-700"
                          : showWrong
                          ? isDark
                            ? "text-rose-300"
                            : "text-rose-700"
                          : isDark
                          ? "text-gray-100"
                          : "text-gray-800"
                      }`}
                    >
                      {option}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
          {selectedIndex !== null && (
            <View className="mt-4">
              <Text
                className={`text-lg font-bold ${
                  timedOut
                    ? isDark
                      ? "text-amber-300"
                      : "text-amber-700"
                    : selectedIndex === quiz.answerIndex
                    ? isDark
                      ? "text-green-300"
                      : "text-green-700"
                    : isDark
                    ? "text-rose-300"
                    : "text-rose-700"
                }`}
              >
                {timedOut
                  ? t("cookingQuiz.timeUp")
                  : selectedIndex === quiz.answerIndex
                  ? t("cookingQuiz.correct")
                  : t("cookingQuiz.incorrect")}
              </Text>
              <Text
                className={`text-base mt-1 font-semibold ${
                  isDark ? "text-gray-200" : "text-gray-800"
                }`}
              >
                {t("cookingQuiz.answer", {
                  answer: quiz.options[quiz.answerIndex],
                })}
              </Text>
              {quiz.explanation ? (
                <Text
                  className={`text-base mt-1 font-semibold ${
                    isDark ? "text-gray-200" : "text-gray-800"
                  }`}
                >
                  {quiz.explanation}
                </Text>
              ) : null}
            </View>
          )}
        </View>
      )}

    </View>
  );
}
