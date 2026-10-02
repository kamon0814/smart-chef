/** 古い購読イベントが新しい状態を上書きしないことを確認する。 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { entitlement } = vi.hoisted(() => ({
  entitlement: { updateMany: vi.fn(), createMany: vi.fn() },
}));
vi.mock("../config/database.js", () => ({ default: { userEntitlement: entitlement } }));
vi.mock("../config/env.js", () => ({ env: { revenuecat: { webhookSecret: "test-secret" } } }));
vi.mock("../utils/logger.js", () => ({ logger: { info: vi.fn() } }));

import { revenuecatWebhook } from "./revenuecatWebhookController.js";

describe("revenuecatWebhook", () => {
  beforeEach(() => vi.clearAllMocks());

  it("条件付き更新で新しい時刻の通知だけを反映する", async () => {
    entitlement.updateMany.mockResolvedValue({ count: 1 });
    const req = {
      headers: { authorization: "Bearer test-secret" },
      body: { event: { app_user_id: "user", type: "EXPIRATION", event_timestamp_ms: 1000 } },
    };
    const res = { json: vi.fn().mockReturnThis(), status: vi.fn().mockReturnThis() };
    await revenuecatWebhook(req as any, res as any);
    expect(entitlement.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: "user", OR: [{ lastEventAt: null }, { lastEventAt: { lt: new Date(1000) } }] },
    }));
    expect(entitlement.createMany).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ success: true });
  });

  it("時刻のない通知は購読状態を変更しない", async () => {
    const req = { headers: { authorization: "Bearer test-secret" }, body: { event: { app_user_id: "user", type: "EXPIRATION" } } };
    const res = { json: vi.fn().mockReturnThis(), status: vi.fn().mockReturnThis() };
    await revenuecatWebhook(req as any, res as any);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(entitlement.updateMany).not.toHaveBeenCalled();
  });
});
