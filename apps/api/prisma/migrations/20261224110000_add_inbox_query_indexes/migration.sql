CREATE INDEX "inbox_messages_workspaceId_createdAt_id_idx" ON "inbox_messages"("workspaceId", "createdAt", "id");
CREATE INDEX "inbox_messages_workspaceId_receivedAt_idx" ON "inbox_messages"("workspaceId", "receivedAt");
CREATE INDEX "inbox_messages_workspaceId_source_createdAt_id_idx" ON "inbox_messages"("workspaceId", "source", "createdAt", "id");
CREATE INDEX "inbox_messages_workspaceId_assignedToId_createdAt_id_idx" ON "inbox_messages"("workspaceId", "assignedToId", "createdAt", "id");
