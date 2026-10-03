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
        body: "本アプリでは、以下の情報を取得・利用する場合があります。\n\n(1) アカウント情報\nメールアドレス、表示名、ならびに Google または Apple 等の外部認証サービスを利用した場合に、当該サービスから提供される認証情報。\n\n(2) 利用データ\n食材スキャン回数、レシピ生成回数、冷蔵庫の在庫情報、お気に入りレシピ、お買い物リスト等、本アプリ内でユーザーが入力または生成したデータ。\n\n(3) 端末情報\nOS 種別、アプリのバージョン等の技術情報。通知の許可状態と設定は端末内で管理します。\n\n(4) 画像データ\n食材スキャン機能において、カメラを通じて撮影された画像。\n\n※画像データは、食材認識処理のために OpenAI API へ送信されます。当方の API サーバーでは画像を永続保存しません。外部サービスでの保持は、提供先のデータ管理方針に従います。",
      },
      {
        title: "2. 利用目的",
        body: "当方は、取得した情報を以下の目的で利用します。\n\n・本アプリのサービス提供（食材認識、レシピ提案、冷蔵庫管理等）\n・ユーザー認証およびアカウント管理\n・無料プランおよび有料（プレミアム）プランの利用制限・課金管理\n・端末内での通知の表示（賞味期限などのお知らせ）\n・広告の表示および最適化\n・サービス品質向上のための分析、改善および不具合対応",
      },
      {
        title: "3. 第三者提供および業務委託",
        body: "当方は、法令に基づく場合を除き、ユーザーの同意なく個人情報を第三者に販売または貸与することはありません。ただし、利用目的の達成に必要な範囲において、以下の外部サービス事業者に対し、業務を委託し、情報を提供する場合があります。\n\n・認証およびデータ保存：Supabase（アカウント認証、セッション管理、冷蔵庫・買い物リスト・保存レシピ等のデータ保存）\n・API の運用：Render（アプリからの認証済みリクエストや AI 処理の中継）\n・課金管理：RevenueCat、Apple App Store、Google Play（アプリ内のユーザー識別子、購入履歴、購読状態の管理）\n・AI 機能（食材認識・レシピ生成）：OpenAI API（画像データやテキストデータを送信します。取扱いは OpenAI のデータ管理方針に従います）\n・広告配信：Google AdMob（デバイス情報や広告IDを使用してパーソナライズされた広告を表示する場合があります。詳細はGoogle AdMobのプライバシーポリシーをご確認ください）\n\nこれらの事業者は、日本国外（主に米国）に所在する場合があり、取得された情報は各事業者のプライバシーポリシーおよびデータ保護方針に従って管理されます。",
      },
      {
        title: "4. カメラ・画像および AI の取扱い",
        body: "本アプリの食材スキャン機能においては、以下の運用を行います。\n\n・当方の API サーバーでは、食材認識に送信された画像を永続保存しません。外部サービスでは、提供先の方針に従ってデータが保持される場合があります。\n・OpenAI API は既定では送信データをモデルの学習に使用しません。学習利用と保持の詳細は OpenAI のデータ管理方針に従います。\n・画像データが広告目的またはユーザー識別目的で利用されることはありません。",
      },
      {
        title: "5. データの保存期間および削除",
        body: "アカウントに紐づくアプリのデータは、ユーザーがアカウントを保持している間、Supabase 等の利用サービスに保存されます。ゲストの冷蔵庫・買い物リストや通知設定などは端末内に保存されます。\n\nユーザーがアカウント削除を行った場合、当該アカウントに関連するデータは、合理的な期間内に削除されます。\n\n※システム上のバックアップに一定期間保存される場合がありますが、これらのデータは順次上書きまたは削除されます。",
      },
      {
        title: "6. セキュリティ対策",
        body: "当方は、個人情報の漏洩、滅失、毀損の防止その他の個人情報の安全管理のため、必要かつ適切な措置を講じます。\n\n具体的には、API 通信の暗号化（HTTPS）、認証、利用者ごとのアクセス制御、入力検証等を行います。",
      },
      {
        title: "7. Cookie・トラッキング技術",
        body: "本アプリで利用する外部 SDK は、広告配信や課金管理のため、端末識別子、IP アドレス、広告の表示・操作情報、購入情報等を取得する場合があります。取得する情報と利用目的は、各提供先のプライバシーポリシーに従います。",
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
    enacted: "制定日：2026年2月5日 ／ 改定日：2026年10月3日",
  },
  en: {
    intro:
      'This Privacy Policy describes how Kamon Lab ("we", "our", or "us") handles personal and related information in connection with the smartphone application "SmartChef" ("the App"). We respect your privacy and strive to comply with the Act on the Protection of Personal Information and other relevant laws and regulations, while managing your information appropriately.',
    sections: [
      {
        title: "1. Information We Collect",
        body: "The App may collect and use the following information.\n\n(1) Account Information\nEmail address, display name, and authentication information provided by external authentication services (such as Google or Apple) when you use them to sign in.\n\n(2) Usage Data\nNumber of ingredient scans, number of recipe generations, refrigerator inventory, saved recipes, shopping lists, and other data that you input or generate within the App.\n\n(3) Device Information\nOS type, app version, and other technical information. Notification permissions and settings are managed on the device.\n\n(4) Image Data\nImages captured through the camera in the ingredient scanning feature.\n\n* Images are sent to the OpenAI API for ingredient recognition. Our API server does not persist these images. Retention by external services follows the providers' data policies.",
      },
      {
        title: "2. Purposes of Use",
        body: "We use the collected information for the following purposes:\n\n・Providing App services (ingredient recognition, recipe suggestions, refrigerator management, etc.)\n・User authentication and account management\n・Managing usage limits and billing for free and premium plans\n・Displaying local notifications (e.g., expiration reminders)\n・Displaying and optimizing advertisements\n・Analysis, improvement, and troubleshooting to enhance service quality",
      },
      {
        title: "3. Third-Party Disclosure and Service Providers",
        body: "We do not sell or lend your personal information to third parties without your consent, except as required by law. However, we may entrust operations to the following external service providers and provide them with information to the extent necessary to achieve the purposes of use:\n\n・Authentication and data storage: Supabase (account authentication, sessions, inventory, shopping lists, and saved recipes)\n・API hosting: Render (processing authenticated App requests and relaying AI requests)\n・Billing: RevenueCat, Apple App Store, and Google Play (App user identifiers, purchase history, and subscription status)\n・AI features (ingredient recognition, recipe generation): OpenAI API (receives images and text under OpenAI's data policies)\n・Advertising: Google AdMob (may use device information and advertising IDs to display personalized ads. Please refer to Google AdMob's privacy policy for details)\n\nThese providers may be located outside Japan (mainly in the United States). Information provided to them is managed in accordance with their respective privacy policies and data protection standards.",
      },
      {
        title: "4. Camera, Images, and AI",
        body: "For the ingredient scanning feature, we operate as follows:\n\n・Our API server does not persist images submitted for ingredient recognition. External providers may retain data under their own policies.\n・OpenAI does not use API data for model training by default. Training use and retention are governed by OpenAI's data policies.\n・Image data is not used for advertising or user identification purposes.",
      },
      {
        title: "5. Data Retention and Deletion",
        body: "App data linked to your account is stored in services such as Supabase while you maintain your account. Guest inventory, guest shopping lists, and notification settings are stored on the device.\n\nIf you delete your account, data associated with that account will be deleted within a reasonable period.\n\n* Data may remain in system backups for a certain period, but such data will be overwritten or deleted in due course.",
      },
      {
        title: "6. Security Measures",
        body: "We take necessary and appropriate measures to prevent leakage, loss, or damage of personal information and to ensure the secure management of personal information.\n\nOur measures include API communication encryption (HTTPS), authentication, per-user access control, and input validation.",
      },
      {
        title: "7. Cookies and Tracking Technologies",
        body: "External SDKs used by the App may collect device identifiers, IP addresses, ad impressions and interactions, and purchase information for advertising or billing. Their data collection and purposes are governed by each provider's privacy policy.",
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
    enacted: "Effective Date: February 5, 2026 / Revised: October 3, 2026",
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
