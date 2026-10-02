/** 翻訳テーブルの初期化と表示言語の切り替えを一か所にまとめる。 */
import { I18n } from "i18n-js";
import en from "./en";
import ja from "./ja";

const i18n = new I18n({ ja, en });
i18n.defaultLocale = "ja";
// 翻訳キーが選択言語にない場合は既定の日本語を使う。
i18n.enableFallback = true;

export const t = (key: string, options?: object) => i18n.t(key, options);
export const setI18nLocale = (locale: string) => {
  i18n.locale = locale;
};
export default i18n;
