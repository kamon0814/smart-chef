/** 旧ブラウザ OAuth からトークンを発行・リダイレクトできないことを確認する。 */
import type { Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";

vi.mock("../config/env.js", () => ({ env: { oauth: {} } }));
vi.mock("../services/oauthService.js", () => ({ authenticateOAuthUser: vi.fn() }));

import { rejectBrowserOAuth } from "./oauthController.js";
import { authenticateOAuthUser } from "../services/oauthService.js";

describe("旧ブラウザ OAuth の停止", () => {
  it("認証済みユーザーと code があっても URL にトークンを返さない", () => {
    const req = { user: { id: "user-1" }, query: { code: "provider-code" } } as unknown as Request;
    const res = { status: vi.fn(), json: vi.fn(), redirect: vi.fn() };
    res.status.mockReturnValue(res);
    rejectBrowserOAuth(req, res as unknown as Response);
    expect(res.status).toHaveBeenCalledWith(410);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      error: "この認証方法は終了しました。アプリからログインしてください。",
    });
    expect(res.redirect).not.toHaveBeenCalled();
    expect(authenticateOAuthUser).not.toHaveBeenCalled();
  });
});
