/**
 * Authentication Context
 * 認証状態を管理するグローバルコンテキスト
 */

import * as authService from "@/services/authService";
import { User } from "@/types";
import { logger } from "@/utils/logger";
import React, { createContext, useContext, useEffect, useState } from "react";

// ============================================
// 型定義
// ============================================

/** 認証処理の結果（throw せず返すことで開発用エラーオーバーレイを出さない） */
export type AuthResult =
  | { success: true; message?: string }
  | { success: false; message: string };

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
  register: (
    email: string,
    password: string,
    name: string
  ) => Promise<AuthResult>;
  loginWithGoogle: () => Promise<User>;
  loginWithApple: () => Promise<User>;
  deleteAccount: () => Promise<void>;
}

// ============================================
// Context作成
// ============================================

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ============================================
// Provider
// ============================================

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  /**
   * アプリ起動時に自動ログイン
   */
  useEffect(() => {
    checkAuth();
  }, []);

  /**
   * 認証状態をチェック
   */
  const checkAuth = async () => {
    try {
      setIsLoading(true);
      const currentUser = await authService.getCurrentUser();

      if (currentUser) {
        setUser(currentUser);
      } else {
        setUser(null);
      }
    } catch (error) {
      logger.warn("Auth check error:", error);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * メール/パスワードでログイン
   * signInWithEmail は throw しないため、エラーオーバーレイは出ない
   */
  const login = async (
    email: string,
    password: string
  ): Promise<AuthResult> => {
    const result = await authService.signInWithEmail(email, password);
    if (result.ok) {
      setUser(result.user);
      return { success: true };
    }
    return { success: false, message: result.message };
  };

  /**
   * Googleでログイン
   */
  const loginWithGoogle = async () => {
    try {
      const result = await authService.signInWithGoogle();
      setUser(result.user);
      return result.user; // ユーザー情報を返す
    } catch (error: any) {
      logger.warn("Google login error:", error);
      // エラーメッセージをそのまま伝播
      throw error;
    }
  };

  /**
   * Appleでログイン
   */
  const loginWithApple = async () => {
    try {
      const result = await authService.signInWithApple();
      setUser(result.user);
      return result.user; // ユーザー情報を返す
    } catch (error: any) {
      logger.warn("Apple login error:", error);
      // エラーメッセージをそのまま伝播
      throw error;
    }
  };

  /**
   * 新規登録
   * 失敗時は throw せず結果を返し、開発用エラーオーバーレイを出さない
   */
  const register = async (
    email: string,
    password: string,
    name: string
  ): Promise<AuthResult> => {
    try {
      const result = await authService.signUpWithEmail(email, password, name);
      if (result.requiresEmailVerification) {
        return {
          success: true,
          message: result.emailSent
            ? "verification_email_sent"
            : "verification_email_send_failed",
        };
      }

      setUser(result.user);
      return { success: true, message: "registered_and_signed_in" };
    } catch (error: any) {
      // エラーメッセージを安全に取得（エラーオブジェクトの構造に関わらず文字列を返す）
      // console.error は使わない（エラーオブジェクトを処理する際に .map が呼ばれる可能性があるため）
      let errorMessage = "ユーザー登録に失敗しました";
      if (error) {
        if (typeof error.message === "string" && error.message) {
          errorMessage = error.message;
        } else if (typeof error === "string") {
          errorMessage = error;
        } else if (error?.error && typeof error.error === "string") {
          errorMessage = error.error;
        }
      }
      return {
        success: false,
        message: errorMessage,
      };
    }
  };

  /**
   * ログアウト
   */
  const logout = async () => {
    try {
      await authService.signOut();
      setUser(null);
    } catch (error) {
      logger.warn("Logout error:", error);
      throw error;
    }
  };

  /**
   * アカウント削除
   */
  const deleteAccount = async () => {
    await authService.deleteAccount();
    setUser(null);
  };

  const value: AuthContextType = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    logout,
    register,
    loginWithGoogle,
    loginWithApple,
    deleteAccount,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ============================================
// Hook
// ============================================

/**
 * 認証コンテキストを使用するカスタムフック
 */
export function useAuth() {
  const context = useContext(AuthContext);

  if (context === undefined) {
    // エミュレーター環境でのエラーを防ぐため、デフォルト値を返す
    console.warn(
      "useAuth is being called outside of AuthProvider. Returning default values."
    );
    return {
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: async (): Promise<AuthResult> => ({ success: false, message: "" }),
      logout: async () => {},
      register: async (): Promise<AuthResult> => ({
        success: false,
        message: "",
      }),
      loginWithGoogle: async () => ({} as User),
      loginWithApple: async () => ({} as User),
      deleteAccount: async () => {},
    };
  }

  return context;
}
