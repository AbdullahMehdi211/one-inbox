import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';
import { MessageStatus } from '@prisma/client';
import { MessageProcessingWorker } from './message-processing.worker';

describe('MessageProcessingWorker', () => {
  let worker: MessageProcessingWorker;
  let jobs: any;
  let prisma: any;
  let classifier: any;
  const settings = { enabled: true, concurrency: 1, pollIntervalMs: 1000, jobLeaseMs: 60_000 } as any;
  const job = { id: 'job-1', workspaceId: 'ws-1', messageId: 'msg-1', attemptCount: 1, maxAttempts: 3, leaseToken: 'token-1' };

  beforeEach(() => {
    jobs = { claimNext: jest.fn().mockResolvedValue(job), renewLease: jest.fn().mockResolvedValue(true), complete: jest.fn().mockResolvedValue(true), failAttempt: jest.fn().mockResolvedValue(undefined) };
    prisma = { inboxMessage: { findFirst: jest.fn().mockResolvedValue({ status: MessageStatus.RECEIVED }) } };
    classifier = { classify: jest.fn().mockResolvedValue({ status: MessageStatus.CLASSIFIED }) };
    worker = new MessageProcessingWorker(prisma, jobs, classifier, settings);
  });

  it('classifies outside the queue transaction and completes the durable job', async () => {
    await expect(worker.processOne()).resolves.toBe(true);
    expect(classifier.classify).toHaveBeenCalledWith(null, 'ws-1', 'msg-1', { jobId: 'job-1', leaseToken: 'token-1', leaseMs: 60_000 });
    expect(jobs.complete).toHaveBeenCalledWith(job);
    expect(jobs.failAttempt).not.toHaveBeenCalled();
  });

  it('retries temporary Ollama unavailability using a safe error category', async () => {
    classifier.classify.mockRejectedValueOnce(new ServiceUnavailableException('details omitted'));
    await worker.processOne();
    expect(jobs.failAttempt).toHaveBeenCalledWith(job, 'classification_unavailable', true);
  });

  it('does not retry malformed provider output', async () => {
    classifier.classify.mockRejectedValueOnce(new BadGatewayException('private provider detail'));
    await worker.processOne();
    expect(jobs.failAttempt).toHaveBeenCalledWith(job, 'classification_invalid', false);
  });

  it('marks deleted messages failed without calling classification', async () => {
    prisma.inboxMessage.findFirst.mockResolvedValueOnce(null);
    await worker.processOne();
    expect(jobs.failAttempt).toHaveBeenCalledWith(job, 'message_missing', false);
    expect(classifier.classify).not.toHaveBeenCalled();
  });

  it('recovers a crash after classification committed without classifying a second time', async () => {
    prisma.inboxMessage.findFirst.mockResolvedValueOnce({ status: MessageStatus.NEEDS_REVIEW });
    await worker.processOne();
    expect(jobs.complete).toHaveBeenCalledWith(job);
    expect(classifier.classify).not.toHaveBeenCalled();
  });

  it('claims in parallel only up to the configured concurrency', async () => {
    const wider = new MessageProcessingWorker(prisma, jobs, classifier, { ...settings, concurrency: 3 });
    jobs.claimNext.mockResolvedValue(null);
    await wider.poll();
    expect(jobs.claimNext).toHaveBeenCalledTimes(3);
  });

  it('waits for an in-flight poll during graceful shutdown and then stops polling', async () => {
    let release!: (claimed: null) => void;
    jobs.claimNext.mockImplementationOnce(() => new Promise((resolve) => { release = resolve; }));
    const active = worker.poll();
    await Promise.resolve();
    let shutdownFinished = false;
    const shutdown = worker.onModuleDestroy().then(() => { shutdownFinished = true; });
    await Promise.resolve();
    expect(shutdownFinished).toBe(false);
    release(null);
    await Promise.all([active, shutdown]);
    expect(shutdownFinished).toBe(true);
    await worker.poll();
    expect(jobs.claimNext).toHaveBeenCalledTimes(1);
  });
});
