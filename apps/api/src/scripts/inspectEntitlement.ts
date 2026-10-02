/**
 * Inspect user + entitlement state for subscription E2E verification.
 *
 * Usage:
 *   tsx src/scripts/inspectEntitlement.ts --email user@example.com
 *   tsx src/scripts/inspectEntitlement.ts --user-id abc123
 */

import prisma from "../config/database.js";

type Args = {
  email?: string;
  userId?: string;
};

function parseArgs(argv: string[]): Args {
  const args: Args = {};

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    const next = argv[i + 1];
    if (token === "--email" && next) {
      args.email = next.trim();
      i += 1;
      continue;
    }
    if (token === "--user-id" && next) {
      args.userId = next.trim();
      i += 1;
      continue;
    }
  }

  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.email && !args.userId) {
    console.error("Usage: --email <email> or --user-id <id>");
    process.exit(1);
  }

  const user = args.userId
    ? await prisma.user.findUnique({
        where: { id: args.userId },
        select: { id: true, email: true, createdAt: true },
      })
    : await prisma.user.findUnique({
        where: { email: args.email! },
        select: { id: true, email: true, createdAt: true },
      });

  if (!user) {
    console.log(
      JSON.stringify(
        {
          found: false,
          message: "user not found",
          query: args,
        },
        null,
        2
      )
    );
    return;
  }

  const entitlement = await prisma.userEntitlement.findUnique({
    where: { userId: user.id },
    select: {
      entitlementId: true,
      isActive: true,
      expiresAt: true,
      source: true,
      lastEventAt: true,
      updatedAt: true,
    },
  });

  const now = Date.now();
  const isActuallyPremium =
    !!entitlement?.isActive &&
    (!entitlement.expiresAt || entitlement.expiresAt.getTime() > now);

  console.log(
    JSON.stringify(
      {
        found: true,
        user: {
          id: user.id,
          email: user.email,
          createdAt: user.createdAt.toISOString(),
        },
        entitlement: entitlement
          ? {
              ...entitlement,
              expiresAt: entitlement.expiresAt?.toISOString() ?? null,
              lastEventAt: entitlement.lastEventAt?.toISOString() ?? null,
              updatedAt: entitlement.updatedAt.toISOString(),
            }
          : null,
        derived: {
          now: new Date(now).toISOString(),
          isActuallyPremium,
        },
      },
      null,
      2
    )
  );
}

main()
  .catch((error) => {
    console.error("inspectEntitlement failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
