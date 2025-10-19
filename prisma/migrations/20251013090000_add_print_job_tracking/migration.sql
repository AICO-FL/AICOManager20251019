-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "PrintJobStatus" AS ENUM ('QUEUED','ACKED','COMPLETED','FAILED','TIMEOUT');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "print_jobs" (
  "jobId" TEXT PRIMARY KEY,
  "aicoId" TEXT NOT NULL,
  "printerId" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "content" TEXT,
  "pdfUrl" TEXT,
  "status" "PrintJobStatus" NOT NULL DEFAULT 'QUEUED',
  "message" TEXT,
  "errorDetails" TEXT,
  "ackedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

-- AddForeignKey
ALTER TABLE "print_jobs"
ADD CONSTRAINT IF NOT EXISTS "print_jobs_printer_fkey"
FOREIGN KEY ("aicoId","printerId") REFERENCES "printers" ("aicoId","printerId") ON DELETE CASCADE ON UPDATE NO ACTION;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "print_jobs_aicoId_printerId_idx" ON "print_jobs" ("aicoId","printerId");



