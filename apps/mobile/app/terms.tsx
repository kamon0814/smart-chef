/**
 * 利用規約（日本語 / English）
 */

import { useColorScheme } from "@/hooks/use-color-scheme";
import { setLocale, useLocale } from "@/hooks/useLocale";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import {
  Linking,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Locale = "ja" | "en";

const CONTENT: Record<
  Locale,
  {
    intro: string;
    sections: { title: string; body: string }[];
    enacted: string;
  }
> = {
  ja: {
    intro:
      "スマシェフをご利用いただきありがとうございます。本利用規約（以下「本規約」）は、Kamon Lab（以下「当方」または「運営者」）が提供するスマートフォンアプリ「スマシェフ」（以下「本アプリ」）の利用条件を定めるものです。",
    sections: [
      {
        title: "第1条（適用）",
        body: "本規約は、本アプリの利用に関する一切の条件に適用されます。\n\nユーザーは、本規約の内容に同意した上で、本アプリを利用するものとします。\n\nユーザーが本アプリをダウンロード、インストール、または使用した時点で、本規約に同意したものとみなします。",
      },
      {
        title: "第2条（利用登録）",
        body: "本アプリでは、メールアドレスおよびパスワード、Googleアカウント、Appleアカウントを用いた利用登録が可能です。\n\n登録時に提供された情報は、本アプリのサービス提供、本人確認、サポート対応の目的で利用されます。\n\nユーザーは、登録情報が常に正確かつ最新の内容であることを保証するものとします。",
      },
      {
        title: "第3条（禁止事項）",
        body: "ユーザーは、本アプリの利用にあたり、以下の行為を行ってはなりません。\n\n・法令または公序良俗に違反する行為\n・本アプリの運営を妨害する行為\n・不正アクセス、なりすまし、その他不正な方法による利用\n・本アプリのシステムに過度な負荷をかける行為\n・本アプリのリバースエンジニアリング、逆コンパイル、逆アセンブル\n・他のユーザーまたは第三者の権利・利益を侵害する行為\n・その他、運営者が不適切と判断する行為",
      },
      {
        title: "第4条（サービスの変更・中断・終了）",
        body: "運営者は、必要に応じて、本アプリの内容の変更、全部または一部の提供の中断を行うことがあります。\n\n前項による変更または中断によりユーザーに生じた損害について、運営者は一切の責任を負いません。ただし、運営者の故意または重過失による場合はこの限りではありません。\n\n運営者は、事前の予告なく、本アプリの提供を終了することができます。",
      },
      {
        title: "第5条（無料プラン・有料プラン）",
        body: "本アプリは、無料で利用できる機能と、有料プラン（プレミアム）により提供される機能があります。\n\n無料プランの利用回数制限、有料プランの料金、内容および提供条件は、アプリ内の表示に従うものとします。\n\n有料プランの支払いは、Apple App StoreまたはGoogle Play Storeの決済システムを通じて行われ、各ストアの利用規約および返金ポリシーが適用されます。",
      },
      {
        title: "第6条（知的財産権）",
        body: "本アプリおよび本アプリに関連するコンテンツに関する著作権、商標権その他の知的財産権は、運営者または正当な権利者に帰属します。\n\nユーザーは、私的利用の範囲を超えて、本アプリの複製、改変、再配布等を行ってはなりません。",
      },
      {
        title: "第7条（免責事項）",
        body: "本アプリが提供するAIによる食材認識およびレシピ提案は参考情報であり、その正確性、完全性、有用性を保証するものではありません。AIが生成する内容は必ずしも正確であるとは限らず、誤りが含まれる可能性があります。\n\n調理、食材の取扱い、摂取については、ユーザー自身の責任において判断するものとします。特に、以下の点について十分にご注意ください：\n\n・アレルギー：本アプリが提案するレシピには、アレルギーを引き起こす可能性のある食材が含まれる場合があります。ユーザーは、自身のアレルギー情報を確認し、レシピに含まれる食材を十分に確認した上で調理・摂取するものとします。アレルギー反応等により生じた損害について、運営者は一切の責任を負いません。\n\n・食品の鮮度、衛生状態：食材の鮮度、衛生状態、保存方法等については、ユーザー自身で確認・判断するものとします。\n\n・調理方法：レシピに記載された調理方法、調理時間、火加減等は参考情報であり、実際の調理環境や使用する器具により結果が異なる場合があります。\n\n本アプリの利用によりユーザーに生じた損害（アレルギー反応、食中毒、怪我、その他の健康被害を含む）について、運営者は、運営者の故意または重過失による場合を除き、一切の責任を負いません。\n\n本アプリは現状有姿で提供されるものであり、運営者は、本アプリの継続的な提供、動作保証、エラーの修正を保証するものではありません。",
      },
      {
        title: "第8条（利用停止・アカウント削除）",
        body: "運営者は、ユーザーが本規約に違反した場合、事前の通知なく、当該ユーザーの利用を停止またはアカウントを削除することができます。\n\nユーザーは、アプリ内の設定からいつでもアカウントを削除することができます。\n\nアカウント削除後、ユーザーのデータは、運営者のプライバシーポリシーに従い、合理的な期間内に削除されます。",
      },
      {
        title: "第9条（個人情報の取り扱い）",
        body: "個人情報の取り扱いについては、別途定めるプライバシーポリシーに従います。\n\nユーザーは、本アプリの利用により、プライバシーポリシーに記載された情報が収集・利用されることに同意するものとします。",
      },
      {
        title: "第10条（返金・キャンセル）",
        body: "有料プランの返金については、Apple App StoreまたはGoogle Play Storeの返金ポリシーに従います。\n\n運営者は、個別の返金対応を行いません。返金に関するお問い合わせは、各ストアのサポート窓口までご連絡ください。",
      },
      {
        title: "第11条（広告）",
        body: "本アプリには広告が表示される場合があります。\n\n広告の内容については、運営者は一切の責任を負いません。広告をクリックしたことにより生じた損害についても、運営者は責任を負いません。",
      },
      {
        title: "第12条（規約の変更）",
        body: "運営者は、必要に応じて、本規約を変更することがあります。\n\n変更後の本規約は、本アプリ内での掲示をもって効力を生じるものとします。\n\n変更後にユーザーが本アプリを利用した場合、当該変更に同意したものとみなします。",
      },
      {
        title: "第13条（分離可能性）",
        body: "本規約のいずれかの条項が無効と判断された場合でも、その他の条項の効力には影響しません。",
      },
      {
        title: "第14条（お問い合わせ）",
        body: "本規約に関するお問い合わせは、以下までご連絡ください。\n\n組織名：Kamon Lab\nメールアドレス：kamonlab.app@gmail.com",
      },
      {
        title: "第15条（準拠法・管轄）",
        body: "本規約の解釈および適用は、日本法に準拠します。\n\n本アプリに関して生じた紛争については、日本国内の裁判所を第一審の専属的合意管轄裁判所とします。",
      },
    ],
    enacted: "制定日：2026年2月5日",
  },
  en: {
    intro:
      'Thank you for using SmartChef. These Terms of Service (the "Terms") govern your use of the smartphone application "SmartChef" (the "App") provided by Kamon Lab ("we", "our", or "the operator").',
    sections: [
      {
        title: "Article 1 (Application)",
        body: "These Terms apply to all conditions related to the use of the App.\n\nBy using the App, you agree to these Terms.\n\nBy downloading, installing, or using the App, you are deemed to have agreed to these Terms.",
      },
      {
        title: "Article 2 (Registration)",
        body: "The App allows registration using email address and password, Google account, or Apple account.\n\nInformation provided during registration will be used for the purposes of providing App services, identity verification, and support.\n\nYou warrant that your registration information is always accurate and up to date.",
      },
      {
        title: "Article 3 (Prohibited Acts)",
        body: "When using the App, you must not engage in the following acts:\n\n・Acts that violate laws or public order and morals\n・Acts that interfere with the operation of the App\n・Unauthorized access, impersonation, or other improper use\n・Acts that place excessive load on the App's systems\n・Reverse engineering, decompilation, or disassembly of the App\n・Acts that infringe on the rights or interests of other users or third parties\n・Other acts deemed inappropriate by the operator",
      },
      {
        title: "Article 4 (Service Changes, Suspension, Termination)",
        body: "We may change the content of the App or suspend all or part of its provision as necessary.\n\nWe shall not be liable for any damages incurred by users due to changes or suspension under the preceding paragraph, except in cases of our willful misconduct or gross negligence.\n\nWe may terminate the provision of the App without prior notice.",
      },
      {
        title: "Article 5 (Free Plan and Paid Plan)",
        body: "The App has features available for free and features provided through a paid plan (Premium).\n\nUsage limits for the free plan, pricing, content, and provision conditions for the paid plan shall be as displayed in the App.\n\nPayments for the paid plan are processed through the Apple App Store or Google Play Store payment systems, and the terms of service and refund policies of each store apply.",
      },
      {
        title: "Article 6 (Intellectual Property Rights)",
        body: "Copyrights, trademarks, and other intellectual property rights related to the App and its content belong to the operator or legitimate rights holders.\n\nYou must not reproduce, modify, redistribute, or otherwise use the App beyond the scope of personal use.",
      },
      {
        title: "Article 7 (Disclaimer)",
        body: 'AI-powered ingredient recognition and recipe suggestions provided by the App are reference information only, and we do not guarantee their accuracy, completeness, or usefulness. AI-generated content may not always be accurate and may contain errors.\n\nCooking, handling of ingredients, and consumption are at your own discretion and responsibility. Please pay particular attention to the following:\n\n・Allergies: Recipes suggested by the App may contain ingredients that can cause allergic reactions. You must check your own allergy information and thoroughly verify the ingredients included in recipes before cooking or consuming them. We shall not be liable for any damages arising from allergic reactions or similar incidents.\n\n・Food freshness and hygiene: You must verify and judge the freshness, hygiene status, storage methods, etc. of ingredients yourself.\n\n・Cooking methods: Cooking methods, cooking times, heat levels, etc. described in recipes are reference information only, and results may vary depending on the actual cooking environment and equipment used.\n\nWe shall not be liable for any damages (including allergic reactions, food poisoning, injuries, and other health hazards) incurred by users due to use of the App, except in cases of our willful misconduct or gross negligence.\n\nThe App is provided "as is," and we do not guarantee continuous provision, operation, or error correction of the App.',
      },
      {
        title: "Article 8 (Suspension and Account Deletion)",
        body: "We may suspend your use or delete your account without prior notice if you violate these Terms.\n\nYou may delete your account at any time from the App settings.\n\nAfter account deletion, user data will be deleted within a reasonable period in accordance with our Privacy Policy.",
      },
      {
        title: "Article 9 (Handling of Personal Information)",
        body: "The handling of personal information is governed by our separately established Privacy Policy.\n\nBy using the App, you agree to the collection and use of information as described in the Privacy Policy.",
      },
      {
        title: "Article 10 (Refunds and Cancellations)",
        body: "Refunds for paid plans are subject to the refund policies of the Apple App Store or Google Play Store.\n\nWe do not handle individual refunds. Please contact the support desk of each store for refund inquiries.",
      },
      {
        title: "Article 11 (Advertising)",
        body: "The App may display advertisements.\n\nWe are not responsible for the content of advertisements. We are also not responsible for any damages arising from clicking on advertisements.",
      },
      {
        title: "Article 12 (Changes to Terms)",
        body: "We may change these Terms as necessary.\n\nChanges to these Terms take effect upon posting in the App.\n\nIf you use the App after changes are made, you are deemed to have agreed to such changes.",
      },
      {
        title: "Article 13 (Severability)",
        body: "If any provision of these Terms is determined to be invalid, the validity of the other provisions shall not be affected.",
      },
      {
        title: "Article 14 (Contact)",
        body: "For inquiries regarding these Terms, please contact us at:\n\nOrganization: Kamon Lab\nEmail: kamonlab.app@gmail.com",
      },
      {
        title: "Article 15 (Governing Law and Jurisdiction)",
        body: "The interpretation and application of these Terms shall be governed by Japanese law.\n\nAny disputes arising in connection with the App shall be subject to the exclusive jurisdiction of Japanese courts as the court of first instance.",
      },
    ],
    enacted: "Effective Date: February 5, 2026",
  },
};

const HEADER_TITLE: Record<Locale, string> = {
  ja: "利用規約",
  en: "Terms of Service",
};

export default function TermsScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const insets = useSafeAreaInsets();
  const locale = useLocale() as Locale;

  const content = CONTENT[locale];

  return (
    <View
      className={`flex-1 ${
        isDark ? "bg-background-dark" : "bg-background-light"
      }`}
    >
      <View
        className={`flex-row items-center px-4 border-b ${
          isDark
            ? "bg-background-dark border-white/10"
            : "bg-white border-gray-200"
        }`}
        style={{ paddingTop: insets.top + 8, paddingBottom: 12 }}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          className="p-2 -ml-2"
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={24}
            color={isDark ? "white" : "#111814"}
          />
        </TouchableOpacity>
        <Text
          className={`flex-1 text-center text-xl font-bold ${
            isDark ? "text-white" : "text-gray-900"
          }`}
        >
          {HEADER_TITLE[locale]}
        </Text>
        <View className="w-10" />
      </View>

      {/* 言語切り替え */}
      <View
        className={`flex-row mx-4 mt-3 mb-2 rounded-xl overflow-hidden ${
          isDark ? "bg-white/5" : "bg-gray-100"
        }`}
      >
        <TouchableOpacity
          onPress={() => setLocale("ja")}
          className={`flex-1 py-2 ${
            locale === "ja"
              ? isDark
                ? "bg-primary"
                : "bg-primary"
              : "bg-transparent"
          }`}
        >
          <Text
            className={`text-center font-medium ${
              locale === "ja"
                ? "text-white"
                : isDark
                ? "text-gray-400"
                : "text-gray-600"
            }`}
          >
            日本語
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setLocale("en")}
          className={`flex-1 py-2 ${
            locale === "en"
              ? isDark
                ? "bg-primary"
                : "bg-primary"
              : "bg-transparent"
          }`}
        >
          <Text
            className={`text-center font-medium ${
              locale === "en"
                ? "text-white"
                : isDark
                ? "text-gray-400"
                : "text-gray-600"
            }`}
          >
            English
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 24,
          paddingBottom: insets.bottom + 32,
        }}
        showsVerticalScrollIndicator={false}
      >
        <Text
          className={`text-base leading-7 mb-6 ${
            isDark ? "text-gray-300" : "text-gray-700"
          }`}
        >
          {content.intro}
        </Text>

        {content.sections.map((section, index) => (
          <View key={index} className="mb-6">
            <Text
              className={`text-base font-bold mb-2 ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              {section.title}
            </Text>
            <Text
              className={`text-base leading-7 ${
                isDark ? "text-gray-400" : "text-gray-600"
              }`}
            >
              {section.body}
            </Text>
          </View>
        ))}

        <Text
          className={`text-sm mt-4 ${
            isDark ? "text-gray-500" : "text-gray-500"
          }`}
        >
          {content.enacted}
        </Text>

        <TouchableOpacity
          onPress={() =>
            Linking.openURL("https://kamon0814.github.io/smartchef-terms/")
          }
          className="mt-4 py-3"
        >
          <Text
            className={`text-sm underline ${
              isDark ? "text-primary" : "text-green-600"
            }`}
          >
            {locale === "ja"
              ? "最新版をWebで見る"
              : "View latest version online"}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}
