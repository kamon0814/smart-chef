/** プレミアム会員を示すクラウンアイコンを描画する。 */
import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { View } from "react-native";

const GOLD = "#f59e0b";
const GOLD_LIGHT = "#fcd34d";

type Props = {
  size?: number;
  /** アイコンの色。省略時はゴールド */
  color?: string;
  /** 背景付きで表示（ホームヘッダー用など） */
  withBackground?: boolean;
  /** ダークモード */
  isDark?: boolean;
};

/** 煌びやかなグロー付きアイコンラッパー（ダーク＋背景付きのときはグローなしでくっきり表示） */
function GlowIcon({
  name,
  size,
  color,
  glowColor,
  noGlow,
}: {
  name: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  size: number;
  color: string;
  glowColor: string;
  noGlow?: boolean;
}) {
  return (
    <View style={{ alignItems: "center", justifyContent: "center" }}>
      {!noGlow && (
        <>
          <View style={{ position: "absolute", opacity: 0.2 }}>
            <MaterialCommunityIcons
              name={name}
              size={size * 1.5}
              color={glowColor}
            />
          </View>
          <View style={{ position: "absolute", opacity: 0.35 }}>
            <MaterialCommunityIcons
              name={name}
              size={size * 1.2}
              color={glowColor}
            />
          </View>
        </>
      )}
      <MaterialCommunityIcons name={name} size={size} color={color} />
    </View>
  );
}

/**
 * プレミアム誘導用アイコン。王冠＋スパークル。
 */
export function PremiumCrownIcon({
  size = 40,
  color = GOLD,
  withBackground = false,
  isDark = false,
}: Props) {
  const crownSize = size * 0.9;
  const sparkleSize = size * 0.18;
  const sparkleSmall = size * 0.12;
  const bgSize = size * 1.15;

  const sparkleStyle = {
    shadowColor: GOLD_LIGHT,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 6,
    elevation: 8,
  };

  const content = (
    <View
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* キラキラ（ホーム画面では非表示） */}
      {!withBackground && (
        <>
          <View
            style={{
              position: "absolute",
              top: -size * 0.05,
              left: -size * 0.02,
              zIndex: 2,
              ...sparkleStyle,
            }}
          >
            <MaterialCommunityIcons
              name="star-four-points"
              size={sparkleSize}
              color={GOLD_LIGHT}
            />
          </View>
          <View
            style={{
              position: "absolute",
              top: -size * 0.05,
              right: -size * 0.02,
              zIndex: 2,
              ...sparkleStyle,
            }}
          >
            <MaterialCommunityIcons
              name="star-four-points"
              size={sparkleSize}
              color={GOLD_LIGHT}
            />
          </View>
          <View
            style={{
              position: "absolute",
              bottom: -size * 0.08,
              left: size * 0.05,
              zIndex: 2,
              ...sparkleStyle,
            }}
          >
            <MaterialCommunityIcons
              name="star-four-points"
              size={sparkleSmall}
              color={GOLD_LIGHT}
            />
          </View>
          <View
            style={{
              position: "absolute",
              bottom: -size * 0.08,
              right: size * 0.05,
              zIndex: 2,
              ...sparkleStyle,
            }}
          >
            <MaterialCommunityIcons
              name="star-four-points"
              size={sparkleSmall}
              color={GOLD_LIGHT}
            />
          </View>
          <View
            style={{
              position: "absolute",
              top: size * 0.02,
              zIndex: 2,
              ...sparkleStyle,
            }}
          >
            <MaterialCommunityIcons
              name="star"
              size={sparkleSmall}
              color={GOLD_LIGHT}
            />
          </View>
          <View
            style={{
              position: "absolute",
              left: -size * 0.08,
              top: size * 0.35,
              zIndex: 2,
              ...sparkleStyle,
            }}
          >
            <MaterialCommunityIcons
              name="diamond-stone"
              size={sparkleSmall}
              color={GOLD_LIGHT}
            />
          </View>
          <View
            style={{
              position: "absolute",
              right: -size * 0.08,
              top: size * 0.35,
              zIndex: 2,
              ...sparkleStyle,
            }}
          >
            <MaterialCommunityIcons
              name="diamond-stone"
              size={sparkleSmall}
              color={GOLD_LIGHT}
            />
          </View>
        </>
      )}
      {/* メインの王冠（ダーク時は影を控えめにして重なり感を抑える） */}
      <View
        style={{
          shadowColor: GOLD,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: isDark ? 0.2 : 0.7,
          shadowRadius: isDark ? 2 : 10,
          elevation: 8,
        }}
      >
        <GlowIcon
          name="crown"
          size={crownSize}
          color={color}
          glowColor={GOLD_LIGHT}
          noGlow={isDark}
        />
      </View>
    </View>
  );

  if (withBackground) {
    return (
      <View
        style={{
          width: bgSize,
          height: bgSize,
          borderRadius: bgSize / 2,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: isDark
            ? "rgba(251,191,36,0.2)"
            : "rgba(251,191,36,0.15)",
          borderWidth: 2,
          borderColor: "rgba(251,191,36,0.5)",
          shadowColor: GOLD,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: isDark ? 0.35 : 0.25,
          shadowRadius: 12,
          elevation: 10,
        }}
      >
        <View style={{ transform: [{ scale: 0.92 }] }}>{content}</View>
      </View>
    );
  }

  return content;
}
