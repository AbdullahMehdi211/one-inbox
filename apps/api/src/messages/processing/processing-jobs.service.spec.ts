import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { MessageProcessingStatus, Prisma } from '@prisma/client';
import { ProcessingJobsService } from './processing-jobs.service';

describe('ProcessingJobsService', () => {
  let prisma: any;
  let service: ProcessingJobsService;
  const settings = { maxAttempts: 3, initialRetryDelayMs: 100, maxRetryDelayMs: 500, jobLeaseMs: 60_000 } as any;

  beforeEach(() => {
    prisma = {
      $executeRaw: jest.fn().mockResolvedValue(0),
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'job-1', workspaceId: 'ws-1', messageId: 'msg-1', attemptCount: 1, maxAttempts: 3, leaseToken: 'token-1' }]),
      messageProcessingJob: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue({ id: 'job-1', status: MessageProcessingStatus.FAILED }),
        findUnique: jest.fn().mockResolvedValue({ id: 'job-1', status: MessageProcessingStatus.PENDING }),
        findMany: jest.fn().mockResolvedValue([{ id: 'job-1' }]),
        count: jest.fn().mockResolvedValue(1),
      },
      workspaceMember: { findUnique: jest.fn().mockResolvedValue({ status: 'ACTIVE', role: 'ADMIN' }) },
      $transaction: jest.fn((ops) => Promise.all(ops)),
    };
    service = new ProcessingJobsService(prisma, settings);
  });

  it('atomically claims one due job using PostgreSQL SKIP LOCKED', async () => {
    await expect(service.claimNext()).resolves.toMatchObject({ id: 'job-1' });
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(String(prisma.$queryRaw.mock.calls[0][0].strings.join(' '))).toContain('FOR UPDATE SKIP LOCKED');
  });

  it('returns the same lease token written by the claim and uses it for subsequent updates', async () => {
    let storedToken: string | undefined;
    prisma.$queryRaw.mockImplementation(async (query: Prisma.Sql) => {
      const sql = query.strings.join(' ');
      storedToken = query.values[1] as string;
      expect(sql).toContain('"leaseToken" = ');
      expect(sql).toContain('job."leaseToken"');
      return [{ id: 'job-1', workspaceId: 'ws-1', messageId: 'msg-1', attemptCount: 1, maxAttempts: 3, leaseToken: storedToken }];
    });
    prisma.messageProcessingJob.updateMany.mockImplementation(async ({ where }: any) => ({
      count: where.leaseToken === storedToken ? 1 : 0,
    }));
    const job = await service.claimNext();
    expect(storedToken).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    expect(job?.leaseToken).toBe(storedToken);
    if (!job) throw new Error('Expected a claimed job');
    await expect(service.renewLease(job)).resolves.toBe(true);
    await expect(service.complete({ ...job, leaseToken: 'incorrect-token' })).resolves.toBe(false);
    await expect(service.complete(job)).resolves.toBe(true);
    await service.failAttempt(job, 'classification_unavailable', true);
    expect(prisma.messageProcessingJob.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { id: job.id, status: MessageProcessingStatus.PROCESSING, leaseToken: storedToken } }),
    );
  });

  it('does not return a duplicate when another worker has already claimed the job', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ id: 'job-a' }]).mockResolvedValueOnce([]);
    const [first, second] = await Promise.all([service.claimNext(), service.claimNext()]);
    expect(first?.id).toBe('job-a');
    expect(second).toBeNull();
  });

  it('schedules exponential retries and fails permanently at the attempt limit', async () => {
    const job = { id: 'job-1', workspaceId: 'ws-1', messageId: 'msg-1', attemptCount: 2, maxAttempts: 3, leaseToken: 'token-1' };
    await service.failAttempt(job, 'classification_unavailable', true);
    expect(prisma.messageProcessingJob.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: MessageProcessingStatus.RETRY_PENDING, lastErrorCategory: 'classification_unavailable', nextRetryAt: expect.any(Date) }) }));
    await service.failAttempt({ ...job, attemptCount: 3 }, 'classification_unavailable', true);
    expect(prisma.messageProcessingJob.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: MessageProcessingStatus.FAILED, lastErrorCategory: 'classification_unavailable' }) }));
  });

  it('does not retry permanent failures', async () => {
    await service.failAttempt({ id: 'job-1', workspaceId: 'ws-1', messageId: 'msg-1', attemptCount: 1, maxAttempts: 3, leaseToken: 'token-1' }, 'classification_invalid', false);
    expect(prisma.messageProcessingJob.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: MessageProcessingStatus.FAILED, lastErrorCategory: 'classification_invalid' }) }));
  });

  it('recovers expired leases before attempting a new claim', async () => {
    await service.claimNext();
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it('returns scoped processing status and hides another workspace job', async () => {
    prisma.messageProcessingJob.findFirst.mockResolvedValueOnce({ status: MessageProcessingStatus.COMPLETED, attemptCount: 1 });
    await expect(service.status('user-1', 'ws-1', 'msg-1')).resolves.toMatchObject({ status: MessageProcessingStatus.COMPLETED });
    expect(prisma.messageProcessingJob.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { workspaceId: 'ws-1', messageId: 'msg-1' } }));
    prisma.messageProcessingJob.findFirst.mockResolvedValueOnce(null);
    await expect(service.status('user-1', 'ws-2', 'msg-1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('paginates failed jobs for workspace administrators only', async () => {
    await expect(service.failed('admin-1', 'ws-1', { page: 2, limit: 10 })).resolves.toMatchObject({ data: [{ id: 'job-1' }], pagination: { page: 2, limit: 10, total: 1, totalPages: 1 } });
    expect(prisma.messageProcessingJob.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { workspaceId: 'ws-1', status: MessageProcessingStatus.FAILED }, skip: 10, take: 10 }));
    prisma.workspaceMember.findUnique.mockResolvedValueOnce({ status: 'ACTIVE', role: 'AGENT' });
    await expect(service.failed('agent-1', 'ws-1', { page: 1, limit: 20 })).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows retry only for an active same-workspace administrator and a failed job', async () => {
    await expect(service.retry('admin-1', 'ws-1', 'msg-1')).resolves.toMatchObject({ status: MessageProcessingStatus.PENDING });
    expect(prisma.messageProcessingJob.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'job-1', workspaceId: 'ws-1', status: MessageProcessingStatus.FAILED }, data: expect.objectContaining({ status: MessageProcessingStatus.PENDING, attemptCount: 0 }) }));
    prisma.workspaceMember.findUnique.mockResolvedValueOnce({ status: 'ACTIVE', role: 'AGENT' });
    await expect(service.retry('agent-1', 'ws-1', 'msg-1')).rejects.toBeInstanceOf(ForbiddenException);
    prisma.messageProcessingJob.findFirst.mockResolvedValueOnce(null);
    await expect(service.retry('admin-1', 'ws-other', 'msg-1')).rejects.toBeInstanceOf(NotFoundException);
    prisma.messageProcessingJob.findFirst.mockResolvedValueOnce({ id: 'job-1', status: MessageProcessingStatus.PROCESSING });
    await expect(service.retry('admin-1', 'ws-1', 'msg-1')).rejects.toBeInstanceOf(ConflictException);
  });

  it('records an enqueued job through the same transaction client', async () => {
    const tx = { messageProcessingJob: { create: jest.fn().mockResolvedValue({ id: 'job-1' }) } } as any;
    await service.enqueue(tx as Prisma.TransactionClient, 'ws-1', 'msg-1');
    expect(tx.messageProcessingJob.create).toHaveBeenCalledWith({ data: { workspaceId: 'ws-1', messageId: 'msg-1', maxAttempts: 3 } });
  });
});
