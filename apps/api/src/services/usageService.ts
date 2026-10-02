/** AI 利用枠。予約を先に確保し、失敗した処理は同じ日付の枠へ戻す。 */
import { DAILY_AD_UNLOCK_LIMIT, DAILY_BASE_LIMIT } from "../config/usageLimits.js";
import prisma from "../config/database.js";
import { TooManyRequestsError } from "../utils/errors.js";

function todayKey(): string {
  return new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

type UsageType = "scan" | "recipe";
type UsageField = "scanBase" | "scanReward" | "recipeBase" | "recipeReward";
type Counters = Record<UsageField, number>;

export interface CheckUsageResult extends Counters {
  allowed: boolean;
  remaining: number;
  adUnlockRemaining: number;
  adUnlockLimit: number;
}

export async function getUsage(identifier: string): Promise<Counters> {
  const row = await prisma.dailyUsage.findUnique({
    where: { identifier_date: { identifier, date: todayKey() } },
  });
  return {
    scanBase: row?.scanBase ?? 0,
    scanReward: row?.scanReward ?? 0,
    recipeBase: row?.recipeBase ?? 0,
    recipeReward: row?.recipeReward ?? 0,
  };
}

/** DB の条件付き UPDATE により、同時リクエストでも上限超過を拒否する。 */
export async function withUsageReservation<T>(
  identifier: string,
  type: UsageType,
  options: { reward?: boolean; isPaid?: boolean },
  operation: () => Promise<T>
): Promise<{ data: T; usage: CheckUsageResult }> {
  if (options.isPaid) {
    const data = await operation();
    return {
      data,
      usage: {
        allowed: true,
        remaining: -1,
        adUnlockRemaining: -1,
        adUnlockLimit: DAILY_AD_UNLOCK_LIMIT,
        ...(await getUsage(identifier)),
      },
    };
  }

  const date = todayKey();
  const reward = options.reward ?? false;
  const field: UsageField = `${type}${reward ? "Reward" : "Base"}`;
  const limit = reward ? DAILY_AD_UNLOCK_LIMIT : DAILY_BASE_LIMIT;
  const where = { identifier_date: { identifier, date } };

  await prisma.dailyUsage.createMany({
    data: [{ identifier, date }],
    skipDuplicates: true,
  });

  // 読み取り後の加算では競合する。DB が条件を満たした 1 件だけ更新する。
  const reserved = await prisma.dailyUsage.updateMany({
    where: { identifier, date, [field]: { lt: limit } },
    data: { [field]: { increment: 1 } },
  });
  if (reserved.count !== 1) {
    throw new TooManyRequestsError(
      reward
        ? `本日の${type === "scan" ? "スキャン" : "レシピ"}広告ボーナス回数の上限に達しました`
        : `本日の${type === "scan" ? "スキャン" : "レシピ提案"}回数の上限に達しました`,
      {
        remaining: 0,
        resetAt: new Date(`${date}T23:59:59.999+09:00`).toISOString(),
      }
    );
  }

  let data: T;
  try {
    data = await operation();
  } catch (error) {
    // リセット時刻を跨いでも予約時の日付に払い戻す。
    await prisma.dailyUsage.updateMany({
      where: { identifier, date, [field]: { gt: 0 } },
      data: { [field]: { decrement: 1 } },
    });
    throw error;
  }
  const row = await prisma.dailyUsage.findUniqueOrThrow({ where });
  const counters: Counters = {
    scanBase: row.scanBase,
    scanReward: row.scanReward,
    recipeBase: row.recipeBase,
    recipeReward: row.recipeReward,
  };
  return {
    data,
    usage: {
      allowed: true,
      remaining: Math.max(0, DAILY_BASE_LIMIT - counters[`${type}Base`]),
      adUnlockRemaining: Math.max(0, DAILY_AD_UNLOCK_LIMIT - counters[`${type}Reward`]),
      adUnlockLimit: DAILY_AD_UNLOCK_LIMIT,
      ...counters,
    },
  };
}
