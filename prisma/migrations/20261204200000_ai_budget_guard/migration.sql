-- CreateTable
CREATE TABLE "AiUsageCounter" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scopeKey" TEXT NOT NULL,
    "requestCount" INTEGER NOT NULL DEFAULT 0,
    "estimatedTokens" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "AiMealCache" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cacheKey" TEXT NOT NULL,
    "itemsJson" TEXT NOT NULL,
    "hitCount" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "AiUsageCounter_scopeKey_key" ON "AiUsageCounter"("scopeKey");

-- CreateIndex
CREATE UNIQUE INDEX "AiMealCache_cacheKey_key" ON "AiMealCache"("cacheKey");

-- CreateIndex
CREATE INDEX "AiMealCache_expiresAt_idx" ON "AiMealCache"("expiresAt");

