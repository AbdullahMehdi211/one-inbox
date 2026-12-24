import { ConflictException } from '@nestjs/common';
import { MessageActivityAction, MessageStatus, MessageType, MessageSource } from '@prisma/client';
import { MessagesService } from '../messages.service';

describe('ingestion persistence reliability', () => {
  const normalized = {
    source: MessageSource.API,
    type: MessageType.TEXT,
    sender: null,
    subject: null,
    content: 'Salam',
    externalId: 'provider-42',
    receivedAt: new Date('2026-01-01T00:00:00.000Z'),
    metadata: { ingestion: { normalizedText: 'Salam' } },
  };
  let service: MessagesService;
  let prisma: any;
  let activityCreate: jest.Mock;
  let messageCreate: jest.Mock;
  let jobCreate: jest.Mock;
  let jobs: { enqueue: jest.Mock };

  beforeEach(() => {
    activityCreate = jest.fn().mockResolvedValue({ id: 'activity-1' });
    messageCreate = jest.fn().mockResolvedValue({ id: 'message-1', status: MessageStatus.RECEIVED });
    jobCreate = jest.fn().mockResolvedValue({ id: 'job-1' });
    const tx = { inboxMessage: { create: messageCreate }, messageActivity: { create: activityCreate }, messageProcessingJob: { create: jobCreate } };
    prisma = {
      workspaceMember: { findUnique: jest.fn().mockResolvedValue({ status: 'ACTIVE' }) },
      department: { findFirst: jest.fn() },
      $transaction: jest.fn((callback: (client: typeof tx) => unknown) => callback(tx)),
    };
    jobs = { enqueue: jest.fn((client: typeof tx, workspaceId: string, messageId: string) => client.messageProcessingJob.create({ data: { workspaceId, messageId, maxAttempts: 5 } })) };
    service = new MessagesService(prisma, { record: jest.fn((client, data) => client.messageActivity.create({ data })) } as any, { normalize: jest.fn().mockReturnValue(normalized) } as any, jobs as any);
  });

  it('persists message and MESSAGE_CREATED activity in the same transaction without message content in metadata', async () => {
    await service.create('user-1', 'workspace-1', { source: MessageSource.API, content: 'Salam', externalId: 'provider-42' } as any);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(messageCreate).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ workspaceId: 'workspace-1', externalId: 'provider-42' }) }));
    expect(activityCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ workspaceId: 'workspace-1', messageId: 'message-1', action: MessageActivityAction.CREATED, metadata: { source: MessageSource.API, type: MessageType.TEXT, externalId: 'provider-42' } }) });
    expect(jobCreate).toHaveBeenCalledWith({ data: { workspaceId: 'workspace-1', messageId: 'message-1', maxAttempts: 5 } });
    expect(JSON.stringify(activityCreate.mock.calls[0][0].data.metadata)).not.toContain('Salam');
  });

  it('surfaces activity failures so Prisma can roll back the message transaction', async () => {
    activityCreate.mockRejectedValueOnce(new Error('database unavailable'));
    await expect(service.create('user-1', 'workspace-1', { source: MessageSource.API, content: 'Salam', externalId: 'provider-42' } as any)).rejects.toThrow('database unavailable');
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(messageCreate).toHaveBeenCalledTimes(1);
    expect(activityCreate).toHaveBeenCalledTimes(1);
  });

  it('surfaces job creation failures so message and audit creation roll back together', async () => {
    jobCreate.mockRejectedValueOnce(new Error('job store unavailable'));
    await expect(service.create('user-1', 'workspace-1', { source: MessageSource.API, content: 'Salam', externalId: 'provider-42' } as any)).rejects.toThrow('job store unavailable');
    expect(messageCreate).toHaveBeenCalledTimes(1);
    expect(activityCreate).toHaveBeenCalledTimes(1);
    expect(jobCreate).toHaveBeenCalledTimes(1);
  });

  it('returns 409 for a retry after the database uniqueness constraint rejects it', async () => {
    const duplicate = Object.assign(new Error('unique constraint'), { code: 'P2002' });
    messageCreate.mockRejectedValueOnce(duplicate);
    await expect(service.create('user-1', 'workspace-1', { source: MessageSource.API, content: 'Salam', externalId: 'provider-42' } as any)).rejects.toBeInstanceOf(ConflictException);
    expect(activityCreate).not.toHaveBeenCalled();
  });

  it('allows only one of two concurrent requests to commit when the unique key conflicts', async () => {
    let committed = false;
    const duplicate = Object.assign(new Error('unique constraint'), { code: 'P2002' });
    messageCreate.mockImplementation(async () => {
      if (committed) throw duplicate;
      committed = true;
      return { id: 'message-1', status: MessageStatus.RECEIVED };
    });
    const request = () => service.create('user-1', 'workspace-1', { source: MessageSource.API, content: 'Salam', externalId: 'provider-42' } as any);
    const results = await Promise.allSettled([request(), request()]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected' && result.reason instanceof ConflictException)).toHaveLength(1);
    expect(activityCreate).toHaveBeenCalledTimes(1);
  });
});
