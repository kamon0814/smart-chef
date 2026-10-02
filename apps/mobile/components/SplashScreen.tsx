/**
 * Splash Screen Component
 * おしゃれなスプラッシュ画面
 */

import { StatusBar } from "expo-status-bar";
import { Image } from "expo-image";
import React, { useEffect, useRef } from "react";
import { Animated, Dimensions, Easing, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

interface SplashScreenProps {
  onAnimationComplete?: () => void;
}

export default function SplashScreen({
  onAnimationComplete,
}: SplashScreenProps) {
  const insets = useSafeAreaInsets();

  // アニメーション値
  const logoScale = useRef(new Animated.Value(0)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const textTranslateY = useRef(new Animated.Value(20)).current;
  const circleScale = useRef(new Animated.Value(0)).current;
  const circleOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // スプラッシュアニメーションのシーケンス
    Animated.parallel([
      // ロゴのスケールアニメーション（バウンス効果）
      Animated.sequence([
        Animated.timing(logoScale, {
          toValue: 1.2,
          duration: 600,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(logoScale, {
          toValue: 1,
          duration: 300,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      // ロゴのフェードイン
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      // テキストのフェードインとスライドアップ
      Animated.parallel([
        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 600,
          delay: 400,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(textTranslateY, {
          toValue: 0,
          duration: 600,
          delay: 400,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      // 背景の円のアニメーション
      Animated.parallel([
        Animated.timing(circleScale, {
          toValue: 1,
          duration: 800,
          delay: 200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(circleOpacity, {
          toValue: 0.3,
          duration: 800,
          delay: 200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    // アニメーション完了後のコールバック（最低1.5秒は表示）
    const timer = setTimeout(() => {
      onAnimationComplete?.();
    }, 1500);

    return () => clearTimeout(timer);
  }, [
    circleOpacity,
    circleScale,
    logoOpacity,
    logoScale,
    onAnimationComplete,
    textOpacity,
    textTranslateY,
  ]);

  return (
    <View
      style={[
        styles.container,
        {
          // Splash screen is always light mode (regardless of OS theme).
          backgroundColor: "#C8E9D0",
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <StatusBar style="dark" />
      {/* メインコンテンツ */}
      <View style={styles.content}>
        {/* ロゴ画像 */}
        <Animated.View
          style={[
            styles.logoContainer,
            {
              transform: [{ scale: logoScale }],
              opacity: logoOpacity,
            },
          ]}
        >
          <Image
            source={require("@/assets/images/splash-icon-hd.png")}
            style={styles.logoImage}
            contentFit="contain"
          />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
    overflow: "hidden",
  },
  backgroundCircle: {
    position: "absolute",
    width: 300,
    height: 300,
    borderRadius: 150,
    opacity: 0.1,
  },
  backgroundCircle2: {
    width: 200,
    height: 200,
    borderRadius: 100,
    top: "20%",
    right: "10%",
    opacity: 0.15,
  },
  content: {
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
    backgroundColor: "transparent",
  },
  logoContainer: {
    marginBottom: 32,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  logoImage: {
    width: SCREEN_WIDTH * 1.5,
    height: SCREEN_HEIGHT * 1.2,
    backgroundColor: "transparent",
  },
});
