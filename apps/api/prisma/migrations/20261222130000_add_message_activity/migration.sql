CREATE TYPE "MessageActivityAction" AS ENUM ('CREATED', 'CLASSIFIED', 'CONFIRMED', 'REJECTED', 'ASSIGNED', 'REASSIGNED', 'UNASSIGNED');

CREATE TABLE "message_activities" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "messageId" UUID NOT NULL,
    "performedById" UUID,
    "action" "MessageActivityAction" NOT NULL,
    "description" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "message_activities_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "message_activities_workspaceId_messageId_createdAt_idx" ON "message_activities"("workspaceId", "messageId", "createdAt");
CREATE INDEX "message_activities_performedById_idx" ON "message_activities"("performedById");
CREATE INDEX "message_activities_action_idx" ON "message_activities"("action");

ALTER TABLE "message_activities" ADD CONSTRAINT "message_activities_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "message_activities" ADD CONSTRAINT "message_activities_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "inbox_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "message_activities" ADD CONSTRAINT "message_activities_performedById_fkey" FOREIGN KEY ("performedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
