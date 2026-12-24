ALTER TYPE "MessageActivityAction" ADD VALUE 'ATTACHMENT_UPLOADED';
ALTER TYPE "MessageActivityAction" ADD VALUE 'ATTACHMENT_DELETED';
CREATE TABLE "message_attachments" (
  "id" UUID NOT NULL,
  "messageId" UUID NOT NULL,
  "uploadedById" UUID,
  "originalFilename" TEXT NOT NULL,
  "storedFilename" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "extension" TEXT NOT NULL,
  "sizeBytes" INTEGER NOT NULL,
  "storageProvider" TEXT NOT NULL DEFAULT 'local',
  "storageKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "message_attachments_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "message_attachments_storedFilename_key" ON "message_attachments"("storedFilename");
CREATE INDEX "message_attachments_messageId_createdAt_idx" ON "message_attachments"("messageId", "createdAt");
CREATE INDEX "message_attachments_uploadedById_idx" ON "message_attachments"("uploadedById");
ALTER TABLE "message_attachments" ADD CONSTRAINT "message_attachments_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "inbox_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "message_attachments" ADD CONSTRAINT "message_attachments_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
