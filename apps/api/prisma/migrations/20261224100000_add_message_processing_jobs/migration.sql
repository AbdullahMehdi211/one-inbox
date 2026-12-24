CREATE TYPE "MessageProcessingStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'RETRY_PENDING');

CREATE TABLE "message_processing_jobs" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "messageId" UUID NOT NULL,
    "status" "MessageProcessingStatus" NOT NULL DEFAULT 'PENDING',
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "nextRetryAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastErrorCategory" TEXT,
    "processingStartedAt" TIMESTAMP(3),
    "leaseExpiresAt" TIMESTAMP(3),
    "leaseToken" UUID,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "message_processing_jobs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "message_processing_jobs_messageId_key" ON "message_processing_jobs"("messageId");
CREATE INDEX "message_processing_jobs_status_nextRetryAt_createdAt_idx" ON "message_processing_jobs"("status", "nextRetryAt", "createdAt");
CREATE INDEX "message_processing_jobs_workspaceId_status_createdAt_idx" ON "message_processing_jobs"("workspaceId", "status", "createdAt");
CREATE INDEX "message_processing_jobs_status_leaseExpiresAt_idx" ON "message_processing_jobs"("status", "leaseExpiresAt");

ALTER TABLE "message_processing_jobs" ADD CONSTRAINT "message_processing_jobs_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "message_processing_jobs" ADD CONSTRAINT "message_processing_jobs_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "inbox_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
