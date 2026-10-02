/**
 * Manually run server-side RevenueCat verification for a specific user.
 *
 * Usage:
 *   tsx src/scripts/verifySubscriptionForUser.ts --user-id abc123
 */

import { verifyAndSync } from "../services/subscriptionService.js";

function getUserId(argv: string[]): string | null {
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--user-id" && argv[i + 1]) {
      return argv[i + 1].trim();
    }
  }
  return null;
}

async function main() {
  const userId = getUserId(process.argv.slice(2));
  if (!userId) {
    console.error("Usage: --user-id <id>");
    process.exit(1);
  }

  const result = await verifyAndSync(userId);
  console.log(
    JSON.stringify(
      {
        userId,
        ...result,
        expiresAt: result.expiresAt?.toISOString() ?? null,
      },
      null,
      2
    )
  );
}

main().catch((error) => {
  console.error("verifySubscriptionForUser failed:", error);
  process.exit(1);
});
