-- CreateTable
CREATE TABLE "user_entitlements" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "entitlementId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "expiresAt" TIMESTAMP(3),
    "lastEventAt" TIMESTAMP(3),
    "source" TEXT NOT NULL DEFAULT 'revenuecat',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_entitlements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_entitlements_userId_key" ON "user_entitlements"("userId");

-- CreateIndex
CREATE INDEX "user_entitlements_entitlementId_idx" ON "user_entitlements"("entitlementId");

-- CreateIndex
CREATE INDEX "user_entitlements_isActive_idx" ON "user_entitlements"("isActive");

-- AddForeignKey
ALTER TABLE "user_entitlements" ADD CONSTRAINT "user_entitlements_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
