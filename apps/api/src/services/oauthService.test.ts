/** 既存アカウントをメール一致だけで別の OAuth ID に連携しないことを確認する。 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("../config/database.js", () => ({ default: prismaMock }));
vi.mock("../config/env.js", () => ({
  env: { jwt: { secret: "test-secret-with-at-least-32-characters" } },
}));

import { findOrCreateUserByApple, findOrCreateUserByGoogle } from "./oauthService.js";

describe("OAuth の既存アカウント連携", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("Apple ID が既に連携済みなら、そのユーザーを返す", async () => {
    const linked = { id: "existing", email: "user@example.com" };
    prismaMock.user.findUnique.mockResolvedValueOnce(linked);

    await expect(
      findOrCreateUserByApple("apple-1")
    ).resolves.toEqual(linked);
    expect(prismaMock.user.create).not.toHaveBeenCalled();
  });

  it("初回の Apple 認証で署名済みメールがない場合は作成しない", async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(null);
    await expect(findOrCreateUserByApple("new-apple-id")).rejects.toMatchObject({ statusCode: 401 });
    expect(prismaMock.user.create).not.toHaveBeenCalled();
  });

  it("Apple ID が異なる既存メールのアカウントに連携しない", async () => {
    prismaMock.user.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "victim", email: "victim@example.com" });

    await expect(
      findOrCreateUserByApple("attacker-apple-id", "victim@example.com")
    ).rejects.toThrow("既存アカウントがあります");
    expect(prismaMock.user.update).not.toHaveBeenCalled();
    expect(prismaMock.user.create).not.toHaveBeenCalled();
  });

  it("Google ID が異なる既存メールのアカウントに連携しない", async () => {
    prismaMock.user.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "victim", email: "victim@example.com" });

    await expect(
      findOrCreateUserByGoogle(
        "attacker-google-id",
        "victim@example.com",
        "Attacker"
      )
    ).rejects.toThrow("既存アカウントがあります");
    expect(prismaMock.user.update).not.toHaveBeenCalled();
    expect(prismaMock.user.create).not.toHaveBeenCalled();
  });
});
