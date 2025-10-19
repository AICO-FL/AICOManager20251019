/*
  Warnings:

  - You are about to drop the column `locationId` on the `printers` table. All the data in the column will be lost.
  - You are about to drop the `locations` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `terminalId` to the `printers` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "printers" DROP CONSTRAINT "printers_locationId_fkey";

-- DropIndex
DROP INDEX "printers_locationId_idx";

-- AlterTable
ALTER TABLE "printers" DROP COLUMN "locationId",
ADD COLUMN     "terminalId" TEXT NOT NULL;

-- DropTable
DROP TABLE "locations";

-- CreateIndex
CREATE INDEX "printers_terminalId_idx" ON "printers"("terminalId");

-- AddForeignKey
ALTER TABLE "printers" ADD CONSTRAINT "printers_terminalId_fkey" FOREIGN KEY ("terminalId") REFERENCES "terminals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
