-- CreateTable
CREATE TABLE "CombatDiscipline" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CombatDiscipline_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CombatTechnique" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "disciplineId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CombatTechnique_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CombatTechnique_disciplineId_fkey" FOREIGN KEY ("disciplineId") REFERENCES "CombatDiscipline" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CombatSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "disciplineId" TEXT NOT NULL,
    "sessionType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "dayDate" TEXT NOT NULL,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "roundCount" INTEGER NOT NULL,
    "roundDurationSec" INTEGER NOT NULL,
    "restDurationSec" INTEGER NOT NULL,
    "perceivedIntensity" INTEGER NOT NULL,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CombatSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CombatSession_disciplineId_fkey" FOREIGN KEY ("disciplineId") REFERENCES "CombatDiscipline" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CombatSessionTechnique" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT NOT NULL,
    "techniqueId" TEXT,
    "techniqueNameSnapshot" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CombatSessionTechnique_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "CombatSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CombatSessionTechnique_techniqueId_fkey" FOREIGN KEY ("techniqueId") REFERENCES "CombatTechnique" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "CombatDiscipline_userId_idx" ON "CombatDiscipline"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "CombatDiscipline_userId_name_key" ON "CombatDiscipline"("userId", "name");

-- CreateIndex
CREATE INDEX "CombatTechnique_userId_disciplineId_idx" ON "CombatTechnique"("userId", "disciplineId");

-- CreateIndex
CREATE UNIQUE INDEX "CombatTechnique_userId_disciplineId_name_key" ON "CombatTechnique"("userId", "disciplineId", "name");

-- CreateIndex
CREATE INDEX "CombatSession_userId_dayDate_idx" ON "CombatSession"("userId", "dayDate");

-- CreateIndex
CREATE INDEX "CombatSession_userId_disciplineId_idx" ON "CombatSession"("userId", "disciplineId");

-- CreateIndex
CREATE INDEX "CombatSession_userId_startedAt_idx" ON "CombatSession"("userId", "startedAt");

-- CreateIndex
CREATE INDEX "CombatSessionTechnique_sessionId_idx" ON "CombatSessionTechnique"("sessionId");

-- CreateIndex
CREATE INDEX "CombatSessionTechnique_techniqueId_idx" ON "CombatSessionTechnique"("techniqueId");
