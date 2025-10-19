/*
  Warnings:

  - The primary key for the `printers` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `id` on the `printers` table. All the data in the column will be lost.
  - You are about to drop the column `terminalId` on the `printers` table. All the data in the column will be lost.
  - Added the required column `aicoId` to the `printers` table without a default value. This is not possible if the table is not empty.
  - Added the required column `printerId` to the `printers` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "printers" DROP CONSTRAINT "printers_terminalId_fkey";

-- DropIndex
DROP INDEX "printers_terminalId_idx";

-- AlterTable
ALTER TABLE "printers" DROP CONSTRAINT "printers_pkey",
DROP COLUMN "id",
DROP COLUMN "terminalId",
ADD COLUMN     "aicoId" TEXT NOT NULL,
ADD COLUMN     "printerId" TEXT NOT NULL,
ADD CONSTRAINT "printers_pkey" PRIMARY KEY ("aicoId", "printerId");

-- AddForeignKey
ALTER TABLE "printers" ADD CONSTRAINT "printers_aicoId_fkey" FOREIGN KEY ("aicoId") REFERENCES "terminals"("aicoId") ON DELETE CASCADE ON UPDATE CASCADE;
