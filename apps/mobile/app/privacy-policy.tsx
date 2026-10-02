/**
 * プライバシーポリシー（日本語 / English）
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
      "本プライバシーポリシーは、Kamon Lab（以下「当方」）が提供するスマートフォンアプリ「スマシェフ」（以下「本アプリ」）における、ユーザーの個人情報および関連情報の取扱いについて定めるものです。当方は、ユーザーのプライバシーを尊重し、個人情報の保護に関する法律その他の関連法令を遵守するとともに、適切な管理に努めます。",
    sections: [
      {
        title: "1. 収集する情報",
        body: "本アプリでは、以下の情報を取得・利用する場合があります。\n\n(1) アカウント情報\nメールアドレス、表示名、ならびに Google または Apple 等の外部認証サービスを利用した場合に、当該サービスから提供される認証情報。\n\n(2) 利用データ\n食材スキャン回数、レシピ生成回数、冷蔵庫の在庫情報、お気に入りレシピ、お買い物リスト等、本アプリ内でユーザーが入力または生成したデータ。\n\n(3) 端末情報\nプッシュ通知送信に必要なデバイストークン、OS 種別、アプリのバージョン等の技術情報。\n\n(4) 画像データ\n食材スキャン機能において、カメラを通じて撮影された画像。\n\n※画像データは、食材認識処理のために一時的に外部 AI サービスへ送信されますが、認識処理以外の目的で利用されることはなく、当方のサーバー上に保存されません。",
      },
      {
        title: "2. 利用目的",
        body: "当方は、取得した情報を以下の目的で利用します。\n\n・本アプリのサービス提供（食材認識、レシピ提案、冷蔵庫管理等）\n・ユーザー認証およびアカウント管理\n・無料プランおよび有料（プレミアム）プランの利用制限・課金管理\n・プッシュ通知の送信（レシピ生成完了等のお知らせ）\n・広告の表示および最適化\n・サービス品質向上のための分析、改善および不具合対応",
      },
      {
        title: "3. 第三者提供および業務委託",
        body: "当方は、法令に基づく場合を除き、ユーザーの同意なく個人情報を第三者に販売または貸与することはありません。ただし、利用目的の達成に必要な範囲において、以下の外部サービス事業者に対し、業務を委託し、情報を提供する場合があります。\n\n・認証およびデータベースの運用：当方のサーバー（日本国内）でユーザー認証・セッション管理・データ保存を行っています\n・AI 機能（食材認識・レシピ生成）：OpenAI API（画像データやテキストデータが一時的に送信されますが、これらのデータは学習目的には使用されません。詳細はOpenAIのプライバシーポリシーをご確認ください）\n・広告配信：Google AdMob（デバイス情報や広告IDを使用してパーソナライズされた広告を表示する場合があります。詳細はGoogle AdMobのプライバシーポリシーをご確認ください）\n\nこれらの事業者は、日本国外（主に米国）に所在する場合があり、取得された情報は各事業者のプライバシーポリシーおよびデータ保護方針に従って管理されます。",
      },
      {
        title: "4. カメラ・画像および AI の取扱い",
        body: "本アプリの食材スキャン機能においては、以下の運用を行います。\n\n・画像は食材認識処理に必要な範囲でのみ利用され、処理完了後に保持または保存されることはありません。\n・送信された画像データおよびテキストデータが、AI モデルの学習目的に再利用されることはありません。\n・画像データが広告目的またはユーザー識別目的で利用されることはありません。",
      },
      {
        title: "5. データの保存期間および削除",
        body: "アカウントに紐づくデータは、ユーザーがアカウントを保持している間、運営者のサーバー（日本国内）に保存されます。\n\nユーザーがアカウント削除を行った場合、当該アカウントに関連するデータは、合理的な期間内に削除されます。\n\n※システム上のバックアップに一定期間保存される場合がありますが、これらのデータは順次上書きまたは削除されます。",
      },
      {
        title: "6. セキュリティ対策",
        body: "当方は、個人情報の漏洩、滅失、毀損の防止その他の個人情報の安全管理のため、必要かつ適切な措置を講じます。\n\n具体的には、通信の暗号化（HTTPS）、アクセス制御、定期的なセキュリティ監査等を実施しています。",
      },
      {
        title: "7. Cookie・トラッキング技術",
        body: "本アプリでは、Cookieやその他のトラッキング技術を使用していません。",
      },
      {
        title: "8. データの匿名化・統計処理",
        body: "当方は、サービス改善のため、個人を特定できない形で統計データを作成し、利用することがあります。",
      },
      {
        title: "9. ユーザーの権利",
        body: "ユーザーは、自己の個人情報について、開示、訂正、削除等を求めることができます。これらの請求は、下記のお問い合わせ先までご連絡ください。\n\nEU圏のユーザーについては、GDPR（一般データ保護規則）に基づく権利を有します。詳細はお問い合わせください。",
      },
      {
        title: "10. お問い合わせ先",
        body: "本プライバシーポリシーに関するお問い合わせは、以下までお願いいたします。\n\n組織名：Kamon Lab\nメールアドレス：kamonlab.app@gmail.com",
      },
      {
        title: "11. プライバシーポリシーの改定",
        body: "当方は、必要に応じて本プライバシーポリシーを改定することがあります。重要な変更がある場合には、本アプリ内等を通じてお知らせします。",
      },
    ],
    enacted: "制定日：2026年2月5日",
  },
  en: {
    intro:
      'This Privacy Policy describes how Kamon Lab ("we", "our", or "us") handles personal and related information in connection with the smartphone application "SmartChef" ("the App"). We respect your privacy and strive to comply with the Act on the Protection of Personal Information and other relevant laws and regulations, while managing your information appropriately.',
    sections: [
      {
        title: "1. Information We Collect",
        body: "The App may collect and use the following information.\n\n(1) Account Information\nEmail address, display name, and authentication information provided by external authentication services (such as Google or Apple) when you use them to sign in.\n\n(2) Usage Data\nNumber of ingredient scans, number of recipe generations, refrigerator inventory, saved recipes, shopping lists, and other data that you input or generate within the App.\n\n(3) Device Information\nDevice tokens required for push notifications, OS type, app version, and other technical information.\n\n(4) Image Data\nImages captured through the camera in the ingredient scanning feature.\n\n* Image data is temporarily sent to external AI services for ingredient recognition purposes only. It is not used for any purpose other than recognition processing and is not stored on our servers.",
      },
      {
        title: "2. Purposes of Use",
        body: "We use the collected information for the following purposes:\n\n・Providing App services (ingredient recognition, recipe suggestions, refrigerator management, etc.)\n・User authentication and account management\n・Managing usage limits and billing for free and premium plans\n・Sending push notifications (e.g., recipe generation completion)\n・Displaying and optimizing advertisements\n・Analysis, improvement, and troubleshooting to enhance service quality",
      },
      {
        title: "3. Third-Party Disclosure and Service Providers",
        body: "We do not sell or lend your personal information to third parties without your consent, except as required by law. However, we may entrust operations to the following external service providers and provide them with information to the extent necessary to achieve the purposes of use:\n\n・Authentication and database operations: Our servers (located in Japan) handle user authentication, session management, and data storage\n・AI features (ingredient recognition, recipe generation): OpenAI API (image and text data are temporarily sent, but these data are not used for training purposes. Please refer to OpenAI's privacy policy for details)\n・Advertising: Google AdMob (may use device information and advertising IDs to display personalized ads. Please refer to Google AdMob's privacy policy for details)\n\nThese providers may be located outside Japan (mainly in the United States). Information provided to them is managed in accordance with their respective privacy policies and data protection standards.",
      },
      {
        title: "4. Camera, Images, and AI",
        body: "For the ingredient scanning feature, we operate as follows:\n\n・Images are used only to the extent necessary for ingredient recognition and are not retained or stored after processing is complete.\n・Image and text data sent for processing are not reused for AI model training purposes.\n・Image data is not used for advertising or user identification purposes.",
      },
      {
        title: "5. Data Retention and Deletion",
        body: "Data linked to your account is stored on our servers (located in Japan) while you maintain your account.\n\nIf you delete your account, data associated with that account will be deleted within a reasonable period.\n\n* Data may remain in system backups for a certain period, but such data will be overwritten or deleted in due course.",
      },
      {
        title: "6. Security Measures",
        body: "We take necessary and appropriate measures to prevent leakage, loss, or damage of personal information and to ensure the secure management of personal information.\n\nSpecifically, we implement encryption of communications (HTTPS), access control, and regular security audits.",
      },
      {
        title: "7. Cookies and Tracking Technologies",
        body: "This App does not use cookies or other tracking technologies.",
      },
      {
        title: "8. Data Anonymization and Statistical Processing",
        body: "We may create and use statistical data in a form that does not identify individuals for the purpose of service improvement.",
      },
      {
        title: "9. Your Rights",
        body: "You may request disclosure, correction, deletion, or other actions regarding your personal information. Please contact us at the address below for such requests.\n\nUsers in the EU have rights under the GDPR (General Data Protection Regulation). Please contact us for details.",
      },
      {
        title: "10. Contact Information",
        body: "For inquiries regarding this Privacy Policy, please contact us at:\n\nOrganization: Kamon Lab\nEmail: kamonlab.app@gmail.com",
      },
      {
        title: "11. Changes to This Privacy Policy",
        body: "We may revise this Privacy Policy as necessary. In the event of significant changes, we will notify you through the App or other appropriate means.",
      },
    ],
    enacted: "Effective Date: February 5, 2026",
  },
};

const HEADER_TITLE: Record<Locale, string> = {
  ja: "プライバシーポリシー",
  en: "Privacy Policy",
};

export default function PrivacyPolicyScreen() {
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
          className={`flex-1 py-2.5 items-center ${
            locale === "ja"
              ? "bg-primary"
              : isDark
              ? "bg-transparent"
              : "bg-transparent"
          }`}
        >
          <Text
            className={`text-sm font-bold ${
              locale === "ja"
                ? "text-gray-900"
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
          className={`flex-1 py-2.5 items-center ${
            locale === "en"
              ? "bg-primary"
              : isDark
              ? "bg-transparent"
              : "bg-transparent"
          }`}
        >
          <Text
            className={`text-sm font-bold ${
              locale === "en"
                ? "text-gray-900"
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
          paddingTop: 16,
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
            Linking.openURL("https://kamon0814.github.io/smartchef-privacy/")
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
