CREATE UNIQUE INDEX "inbox_messages_workspaceId_source_externalId_key"
ON "inbox_messages"("workspaceId", "source", "externalId");
