/**
 * Logger
 * - debug/info/warn: dev only
 * - error: always
 */

type LogArgs = Parameters<typeof console.log>;

export const logger = {
  debug: (...args: LogArgs) => {
    if (__DEV__) console.log(...args);
  },
  info: (...args: LogArgs) => {
    if (__DEV__) console.log(...args);
  },
  warn: (...args: LogArgs) => {
    if (__DEV__) console.warn(...args);
  },
  error: (...args: LogArgs) => {
    if (__DEV__) {
      // 開発時の赤エラーオーバーレイを避けるため warn に寄せる
      console.warn(...args);
      return;
    }
    console.error(...args);
  },
};
