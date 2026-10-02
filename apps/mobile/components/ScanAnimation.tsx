/**
 * スキャン中アニメーション
 * AI食材認識中の表示用
 */

import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocale } from "@/hooks/useLocale";
import { t } from "@/i18n";
import React, { useEffect, useRef } from "react";
import { Animated, Easing, Text, View } from "react-native";
import { useColorScheme } from "../hooks/use-color-scheme";

const PRIMARY = "#2bee7c";
const PRIMARY_GLOW = "rgba(43, 238, 124, 0.35)";

interface ScanAnimationProps {
  visible: boolean;
  message?: string;
}

export default function ScanAnimation({
  visible,
  message,
}: ScanAnimationProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  useLocale();
  const pulse = useRef(new Animated.Value(1)).current;
  const rotateOuter = useRef(new Animated.Value(0)).current;
  const rotateInner = useRef(new Animated.Value(0)).current;
  const ringOpacity = useRef(new Animated.Value(0.6)).current;
  const textFade = useRef(new Animated.Value(0)).current;
  const resolvedMessage = message ?? t("scanAnimation.scanning");

  useEffect(() => {
    if (visible) {
      // 中央のゆったりしたパルス
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, {
            toValue: 1.06,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulse, {
            toValue: 1,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ).start();

      // 外側リング：ゆっくり正回転
      Animated.loop(
        Animated.timing(rotateOuter, {
          toValue: 1,
          duration: 4000,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      ).start();

      // 内側リング：ゆっくり逆回転
      Animated.loop(
        Animated.timing(rotateInner, {
          toValue: 1,
          duration: 3500,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      ).start();

      // リングの透明度ゆらぎ
      Animated.loop(
        Animated.sequence([
          Animated.timing(ringOpacity, {
            toValue: 0.35,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(ringOpacity, {
            toValue: 0.7,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      ).start();

      // テキストフェードイン
      Animated.timing(textFade, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, pulse, ringOpacity, rotateInner, rotateOuter, textFade]);

  if (!visible) return null;

  const spinOuter = rotateOuter.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });
  const spinInner = rotateInner.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "-360deg"],
  });

  return (
    <View className="flex-1 items-center justify-center px-10">
      {/* 外側グロー＋リング群 */}
      <View
        style={{
          width: 200,
          height: 200,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {/* 一番外：点線風のゆっくり回転 */}
        <Animated.View
          style={{
            position: "absolute",
            width: 176,
            height: 176,
            borderRadius: 88,
            borderWidth: 2,
            borderStyle: "dashed",
            borderColor: PRIMARY,
            opacity: ringOpacity,
            transform: [{ rotate: spinOuter }],
          }}
        />
        {/* 中：逆回転の細いリング */}
        <Animated.View
          style={{
            position: "absolute",
            width: 152,
            height: 152,
            borderRadius: 76,
            borderWidth: 1.5,
            borderColor: PRIMARY_GLOW,
            opacity: ringOpacity,
            transform: [{ rotate: spinInner }],
          }}
        />
        {/* 中央サークル＋アイコン */}
        <Animated.View
          style={{
            transform: [{ scale: pulse }],
            width: 100,
            height: 100,
            borderRadius: 50,
            backgroundColor: PRIMARY_GLOW,
            alignItems: "center",
            justifyContent: "center",
            shadowColor: PRIMARY,
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.4,
            shadowRadius: 16,
            elevation: 8,
          }}
        >
          <MaterialCommunityIcons name="camera" size={44} color={PRIMARY} />
        </Animated.View>
      </View>

      <Animated.View
        style={{ opacity: textFade }}
        className="items-center mt-8"
      >
        <Text
          className={`text-xl font-bold mb-1.5 ${
            isDark ? "text-white" : "text-gray-900"
          }`}
        >
          {t("scanAnimation.scanning")}
        </Text>
        <Text
          className={`text-[15px] ${
            isDark ? "text-gray-400" : "text-gray-600"
          }`}
        >
          {resolvedMessage}
        </Text>
        <View className="flex-row gap-2 mt-5">
          {[0, 1, 2].map((i) => (
            <DotIndicator key={i} delay={i * 220} isDark={isDark} />
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

function DotIndicator({ delay, isDark }: { delay: number; isDark: boolean }) {
  const scale = useRef(new Animated.Value(0.85)).current;
  const opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.parallel([
          Animated.timing(scale, {
            toValue: 1.2,
            duration: 450,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 1,
            duration: 450,
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(scale, {
            toValue: 0.85,
            duration: 450,
            easing: Easing.in(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 0.4,
            duration: 450,
            useNativeDriver: true,
          }),
        ]),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [delay, opacity, scale]);

  return (
    <Animated.View
      style={{
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: PRIMARY,
        opacity,
        transform: [{ scale }],
      }}
    />
  );
}
