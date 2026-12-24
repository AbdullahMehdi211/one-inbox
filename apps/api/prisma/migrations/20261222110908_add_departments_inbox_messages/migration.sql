-- CreateEnum
CREATE TYPE "MessageSource" AS ENUM ('WHATSAPP', 'EMAIL', 'SMS', 'WEB_UPLOAD', 'API');

-- CreateEnum
CREATE TYPE "MessageType" AS ENUM ('TEXT', 'VOICE', 'IMAGE', 'DOCUMENT');

-- CreateEnum
CREATE TYPE "MessageStatus" AS ENUM ('RECEIVED', 'CLASSIFIED', 'NEEDS_REVIEW', 'CONFIRMED', 'REJECTED');

-- CreateTable
CREATE TABLE "departments" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inbox_messages" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "departmentId" UUID,
    "source" "MessageSource" NOT NULL,
    "type" "MessageType" NOT NULL DEFAULT 'TEXT',
    "status" "MessageStatus" NOT NULL DEFAULT 'RECEIVED',
    "sender" TEXT,
    "subject" TEXT,
    "content" TEXT,
    "mediaUrl" TEXT,
    "externalId" TEXT,
    "classificationConfidence" DOUBLE PRECISION,
    "classificationReason" TEXT,
    "rawPayload" JSONB,
    "assignedToId" UUID,
    "reviewedById" UUID,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inbox_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "departments_workspaceId_isActive_idx" ON "departments"("workspaceId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "departments_workspaceId_name_key" ON "departments"("workspaceId", "name");

-- CreateIndex
CREATE INDEX "inbox_messages_workspaceId_status_receivedAt_idx" ON "inbox_messages"("workspaceId", "status", "receivedAt");

-- CreateIndex
CREATE INDEX "inbox_messages_workspaceId_departmentId_idx" ON "inbox_messages"("workspaceId", "departmentId");

-- CreateIndex
CREATE INDEX "inbox_messages_assignedToId_status_idx" ON "inbox_messages"("assignedToId", "status");

-- CreateIndex
CREATE INDEX "inbox_messages_source_externalId_idx" ON "inbox_messages"("source", "externalId");

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbox_messages" ADD CONSTRAINT "inbox_messages_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbox_messages" ADD CONSTRAINT "inbox_messages_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbox_messages" ADD CONSTRAINT "inbox_messages_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbox_messages" ADD CONSTRAINT "inbox_messages_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
