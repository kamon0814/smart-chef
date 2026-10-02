/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * スマシェフ theme colors based on the design system.
 */

import { Platform } from "react-native";

const primaryColor = "#2bee7c";
const backgroundLightColor = "#f6f8f7";
const backgroundDarkColor = "#102218";

export const Colors = {
  light: {
    text: "#111814",
    background: backgroundLightColor,
    tint: primaryColor,
    icon: "#618972",
    tabIconDefault: "#6b7280",
    tabIconSelected: primaryColor,
    primary: primaryColor,
    secondary: "#618972",
  },
  dark: {
    text: "#ECEDEE",
    background: backgroundDarkColor,
    tint: primaryColor,
    icon: "#9ca3af",
    tabIconDefault: "#9ca3af",
    tabIconSelected: primaryColor,
    primary: primaryColor,
    secondary: "#618972",
  },
};

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: "system-ui",
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: "ui-serif",
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: "ui-rounded",
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: "ui-monospace",
  },
  default: {
    sans: "normal",
    serif: "serif",
    rounded: "normal",
    mono: "monospace",
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded:
      "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
