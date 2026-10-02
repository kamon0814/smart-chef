/** 認証コンテキストの初期化、ログイン、登録、失敗時の状態遷移を確認する。 */
import React from "react";
import TestRenderer, { act } from "react-test-renderer";

const mockGetCurrentUser = jest.fn();
const mockSignInWithEmail = jest.fn();
const mockSignOut = jest.fn();
const mockSignUpWithEmail = jest.fn();
const mockSignInWithGoogle = jest.fn();
const mockSignInWithApple = jest.fn();
const mockDeleteAccount = jest.fn();
const mockClearCurrentUserInformation = jest.fn();

jest.mock("@/services/authService", () => ({
  getCurrentUser: (...args: unknown[]) => mockGetCurrentUser(...args),
  signInWithEmail: (...args: unknown[]) => mockSignInWithEmail(...args),
  signOut: (...args: unknown[]) => mockSignOut(...args),
  signUpWithEmail: (...args: unknown[]) => mockSignUpWithEmail(...args),
  signInWithGoogle: (...args: unknown[]) => mockSignInWithGoogle(...args),
  signInWithApple: (...args: unknown[]) => mockSignInWithApple(...args),
  deleteAccount: (...args: unknown[]) => mockDeleteAccount(...args),
}));

jest.mock("@/services/informationStorage", () => ({
  clearCurrentUserInformation: (...args: unknown[]) =>
    mockClearCurrentUserInformation(...args),
}));

import { AuthProvider, useAuth } from "../../contexts/AuthContext";

let latestAuth: ReturnType<typeof useAuth> | null = null;

function AuthConsumer() {
  latestAuth = useAuth();
  return null;
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function renderAuthTree(
  element: React.ReactElement = (
    <AuthProvider>
      <AuthConsumer />
    </AuthProvider>
  )
) {
  let renderer!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = TestRenderer.create(element);
  });
  await flush();
  return renderer;
}

describe("contexts/AuthContext", () => {
  let warnSpy: jest.SpyInstance;
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    latestAuth = null;
    mockGetCurrentUser.mockResolvedValue(null);
    warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
    errorSpy.mockRestore();
  });

  it("Provider外のuseAuthはデフォルト値を返す", async () => {
    await act(async () => {
      TestRenderer.create(<AuthConsumer />);
    });

    expect(latestAuth).not.toBeNull();
    expect(latestAuth!.isAuthenticated).toBe(false);
    await expect(latestAuth!.login("a", "b")).resolves.toEqual({
      success: false,
      message: "",
    });
  });

  it("初期化時に getCurrentUser 結果で認証状態を設定する", async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: "u1",
      email: "u@example.com",
      name: "User",
    });

    await renderAuthTree();

    expect(latestAuth!.user).toEqual({
      id: "u1",
      email: "u@example.com",
      name: "User",
    });
    expect(latestAuth!.isAuthenticated).toBe(true);
    expect(latestAuth!.isLoading).toBe(false);
  });

  it("login は成功/失敗を AuthResult に変換する", async () => {
    await renderAuthTree();

    mockSignInWithEmail.mockResolvedValueOnce({
      ok: true,
      user: { id: "u2", email: "u2@example.com", name: "User2" },
      tokens: { accessToken: "a", refreshToken: "r" },
    });

    let okResult: any;
    await act(async () => {
      okResult = await latestAuth!.login("u2@example.com", "pass");
    });

    expect(okResult).toEqual({ success: true });
    expect(latestAuth!.user).toEqual({
      id: "u2",
      email: "u2@example.com",
      name: "User2",
    });

    mockSignInWithEmail.mockResolvedValueOnce({
      ok: false,
      message: "ログイン失敗",
    });

    let ngResult: any;
    await act(async () => {
      ngResult = await latestAuth!.login("u2@example.com", "bad");
    });

    expect(ngResult).toEqual({ success: false, message: "ログイン失敗" });
  });

  it("register は emailSent とエラーを AuthResult に変換する", async () => {
    await renderAuthTree();

    mockSignUpWithEmail.mockResolvedValueOnce({
      email: "new@example.com",
      requiresEmailVerification: true,
      emailSent: true,
    });

    await expect(
      latestAuth!.register("new@example.com", "Password123", "New")
    ).resolves.toEqual({
      success: true,
      message: "verification_email_sent",
    });

    mockSignUpWithEmail.mockRejectedValueOnce(new Error("登録失敗"));

    await expect(
      latestAuth!.register("new@example.com", "Password123", "New")
    ).resolves.toEqual({
      success: false,
      message: "登録失敗",
    });
  });

  it("logout は signOut を実行し user を null にする", async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: "u1",
      email: "u@example.com",
      name: "User",
    });

    await renderAuthTree();

    mockSignOut.mockResolvedValue(undefined);

    await act(async () => {
      await latestAuth!.logout();
    });

    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(latestAuth!.user).toBeNull();
    expect(latestAuth!.isAuthenticated).toBe(false);
  });

  it("loginWithGoogle/loginWithApple は user を設定し、失敗時は例外を伝播する", async () => {
    await renderAuthTree();

    mockSignInWithGoogle.mockResolvedValueOnce({
      user: { id: "g1", email: "g@example.com", name: "Google User" },
      tokens: { accessToken: "a", refreshToken: "r" },
    });

    let googleUser: any;
    await act(async () => {
      googleUser = await latestAuth!.loginWithGoogle();
    });
    await flush();

    expect(googleUser).toEqual({
      id: "g1",
      email: "g@example.com",
      name: "Google User",
    });
    expect(latestAuth!.user).toEqual({
      id: "g1",
      email: "g@example.com",
      name: "Google User",
    });

    const appleError = new Error("apple failed");
    mockSignInWithApple.mockRejectedValueOnce(appleError);

    await expect(latestAuth!.loginWithApple()).rejects.toThrow("apple failed");
  });

  it("deleteAccount はサービス実行後に user を null にする", async () => {
    mockGetCurrentUser.mockResolvedValue({
      id: "u1",
      email: "u@example.com",
      name: "User",
    });

    await renderAuthTree();

    mockDeleteAccount.mockResolvedValue(undefined);

    await act(async () => {
      await latestAuth!.deleteAccount();
    });

    expect(mockDeleteAccount).toHaveBeenCalledTimes(1);
    expect(latestAuth!.user).toBeNull();
  });
});
