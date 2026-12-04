-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Profile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Europe/Paris',
    "weightUnit" TEXT NOT NULL DEFAULT 'KG',
    "waterUnit" TEXT NOT NULL DEFAULT 'ML',
    "heightCm" REAL,
    "birthDate" DATETIME,
    "biologicalSex" TEXT,
    "ageYears" INTEGER,
    "activityLevel" TEXT,
    "primaryGoal" TEXT,
    "experienceLevel" TEXT,
    "trainingPreference" TEXT,
    "equipmentAccess" TEXT,
    "sessionDurationMin" INTEGER,
    "dietaryNotes" TEXT,
    "physicalConstraints" TEXT,
    "onboardingCompleted" BOOLEAN NOT NULL DEFAULT false,
    "onboardingCompletedAt" DATETIME,
    "dailyWaterTargetMl" INTEGER NOT NULL DEFAULT 2500,
    "targetWeightKg" REAL,
    "weeklyWorkoutTarget" INTEGER NOT NULL DEFAULT 4,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Profile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Profile" ("birthDate", "createdAt", "dailyWaterTargetMl", "heightCm", "id", "targetWeightKg", "timezone", "updatedAt", "userId", "waterUnit", "weeklyWorkoutTarget", "weightUnit") SELECT "birthDate", "createdAt", "dailyWaterTargetMl", "heightCm", "id", "targetWeightKg", "timezone", "updatedAt", "userId", "waterUnit", "weeklyWorkoutTarget", "weightUnit" FROM "Profile";
DROP TABLE "Profile";
ALTER TABLE "new_Profile" RENAME TO "Profile";
CREATE UNIQUE INDEX "Profile_userId_key" ON "Profile"("userId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

