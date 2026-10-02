/** 独自 JWT のアクセストークンと更新トークンを用途別に検証する。 */
import jwt from "jsonwebtoken";
import { describe, expect, it, vi } from "vitest";

vi.mock("../config/env.js", () => ({
  env: {
    jwt: {
      secret: "test-secret-with-at-least-32-characters",
      expiresIn: "7d",
      refreshExpiresIn: "30d",
    },
  },
}));

import {
  generateAccessToken,
  generateRefreshToken,
  verifyToken,
} from "./jwt.js";

const user = { userId: "user-1", email: "user@example.com" };

describe("独自 JWT の用途分離", () => {
  it("アクセストークンだけを API 認証に使える", () => {
    const accessToken = generateAccessToken(user);
    expect(verifyToken(accessToken)).toMatchObject({ ...user, tokenUse: "access" });
  });

  it("更新トークンを API 認証に流用できない", () => {
    const refreshToken = generateRefreshToken(user);
    expect(() => verifyToken(refreshToken)).toThrow("無効なトークンです");
  });

  it("用途を区別できない旧形式の JWT を拒否する", () => {
    const oldToken = jwt.sign(user, "test-secret-with-at-least-32-characters", {
      expiresIn: "7d",
    });
    expect(() => verifyToken(oldToken)).toThrow("無効なトークンです");
  });
});
