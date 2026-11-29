-- AlterTable
ALTER TABLE "Food" ADD COLUMN "barcode" TEXT;
ALTER TABLE "Food" ADD COLUMN "barcodeFormat" TEXT;
ALTER TABLE "Food" ADD COLUMN "externalSource" TEXT;
ALTER TABLE "Food" ADD COLUMN "externalSourceId" TEXT;
ALTER TABLE "Food" ADD COLUMN "nutriScore" TEXT;

-- CreateTable
CREATE TABLE "BarcodeCache" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "barcode" TEXT NOT NULL,
    "barcodeFormat" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "externalId" TEXT,
    "productName" TEXT NOT NULL,
    "brand" TEXT,
    "category" TEXT,
    "referenceQuantity" REAL NOT NULL DEFAULT 100,
    "referenceUnit" TEXT NOT NULL DEFAULT 'G',
    "servingSize" REAL,
    "servingUnit" TEXT,
    "calories" REAL,
    "proteinG" REAL,
    "carbsG" REAL,
    "fatG" REAL,
    "fiberG" REAL,
    "nutriScore" TEXT,
    "imageUrl" TEXT,
    "fetchedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "BarcodeCache_barcode_key" ON "BarcodeCache"("barcode");

-- CreateIndex
CREATE INDEX "BarcodeCache_expiresAt_idx" ON "BarcodeCache"("expiresAt");

-- CreateIndex
CREATE INDEX "Food_userId_barcode_idx" ON "Food"("userId", "barcode");
