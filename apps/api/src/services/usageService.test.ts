/** 利用枠が処理前に確保され、失敗時のみ払い戻されることを確認する。 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { dailyUsage } = vi.hoisted(() => ({
  dailyUsage: {
    createMany: vi.fn(),
    updateMany: vi.fn(),
    findUniqueOrThrow: vi.fn(),
  },
}));
vi.mock("../config/database.js", () => ({ default: { dailyUsage } }));

import { withUsageReservation } from "./usageService.js";

describe("withUsageReservation", () => {
  beforeEach(() => vi.clearAllMocks());

  it("予約が上限を超えた場合、外部 API を呼ばない", async () => {
    dailyUsage.updateMany.mockResolvedValue({ count: 0 });
    const operation = vi.fn();
    await expect(withUsageReservation("user", "scan", {}, operation)).rejects.toMatchObject({ statusCode: 429 });
    expect(operation).not.toHaveBeenCalled();
  });

  it("処理に失敗した場合、確保した枠を同じ日付へ戻す", async () => {
    dailyUsage.updateMany.mockResolvedValue({ count: 1 });
    await expect(withUsageReservation("user", "recipe", {}, async () => {
      throw new Error("AI unavailable");
    })).rejects.toThrow("AI unavailable");
    expect(dailyUsage.updateMany).toHaveBeenCalledTimes(2);
    const reservation = dailyUsage.updateMany.mock.calls[0][0];
    const refund = dailyUsage.updateMany.mock.calls[1][0];
    expect(reservation.data.recipeBase).toEqual({ increment: 1 });
    expect(refund.data.recipeBase).toEqual({ decrement: 1 });
    expect(refund.where.date).toBe(reservation.where.date);
  });

  it("成功時は確保した枠を使い、払い戻さない", async () => {
    dailyUsage.updateMany.mockResolvedValue({ count: 1 });
    dailyUsage.findUniqueOrThrow.mockResolvedValue({
      scanBase: 1, scanReward: 0, recipeBase: 0, recipeReward: 0,
    });
    const result = await withUsageReservation("user", "scan", {}, async () => "ok");
    expect(result.data).toBe("ok");
    expect(result.usage.remaining).toBe(2);
    expect(dailyUsage.updateMany).toHaveBeenCalledTimes(1);
  });
});
