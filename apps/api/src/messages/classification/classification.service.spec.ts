import { BadGatewayException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { MessageStatus } from '@prisma/client';
import { ClassificationService } from './classification.service';
import { allowedDepartments } from './classification-departments';
import { buildClassificationPrompt } from './ollama-classification.provider';

describe('ClassificationService', () => {
  const message = { id: 'message-1', workspaceId: 'workspace-1', content: 'Please send invoice', subject: null, sender: null };
  let prisma: any;
  let provider: any;
  let service: ClassificationService;
  let threshold = '0.75';
  const config = { get: (key: string) => key === 'CLASSIFICATION_CONFIDENCE_THRESHOLD' ? threshold : undefined };

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn(async (callback: any) => callback({ inboxMessage: prisma.inboxMessage, messageActivity: { create: jest.fn().mockResolvedValue({ id: 'activity' }) } })),
      workspaceMember: { findUnique: jest.fn().mockResolvedValue({ status: 'ACTIVE' }) },
      inboxMessage: { findFirst: jest.fn().mockResolvedValue(message), update: jest.fn().mockImplementation(({ data }) => Promise.resolve(data)) },
      messageProcessingJob: { findFirst: jest.fn().mockResolvedValue({ id: 'job-1' }) },
      department: { findMany: jest.fn().mockResolvedValue([{ id: 'finance-id', name: 'Finance' }]) },
    };
    provider = { classify: jest.fn().mockResolvedValue({ departmentName: 'Finance', needsReview: false, confidence: 0.9, reason: 'Invoice request', entities: { intent: 'invoice' } }) };
    threshold = '0.75';
    service = new ClassificationService(prisma, config as any, provider, { record: jest.fn(async (tx: any, data: any) => tx.messageActivity.create({ data })) } as any);
  });

  it('saves valid high-confidence classification', async () => {
    await service.classify('user-1', 'workspace-1', 'message-1');
    expect(prisma.inboxMessage.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ departmentId: 'finance-id', status: MessageStatus.CLASSIFIED }) }));
    expect(prisma.$transaction).toHaveBeenCalled();
  });

  it.each(['NaN', 'Infinity', '-0.1', '1.01', 'not-a-number'])('rejects invalid confidence threshold %s safely', async (value) => {
    threshold = value;
    await expect(service.classify('user-1', 'workspace-1', 'message-1')).rejects.toThrow('Classification is temporarily unavailable');
    expect(provider.classify).not.toHaveBeenCalled();
  });

  it('defaults an unset threshold to 0.75', async () => {
    threshold = undefined as any;
    await service.classify('user-1', 'workspace-1', 'message-1');
    expect(prisma.inboxMessage.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: MessageStatus.CLASSIFIED }) }));
  });

  it('preserves null payload by storing entities alongside an empty object', async () => {
    prisma.inboxMessage.findFirst.mockResolvedValue({ ...message, rawPayload: null });
    await service.classify('user-1', 'workspace-1', 'message-1');
    expect(prisma.inboxMessage.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ rawPayload: { classification: { entities: { intent: 'invoice' } } } }) }));
  });

  it('preserves existing raw payload information', async () => {
    prisma.inboxMessage.findFirst.mockResolvedValue({ ...message, rawPayload: { source: 'email', originalId: 'abc' } });
    await service.classify('user-1', 'workspace-1', 'message-1');
    expect(prisma.inboxMessage.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ rawPayload: { source: 'email', originalId: 'abc', classification: { entities: { intent: 'invoice' } } } }) }));
  });

  it('matches department names trimmed and case-insensitively', async () => {
    prisma.department.findMany.mockResolvedValue([{ id: 'finance-id', name: '  FINANCE  ' }]);
    provider.classify.mockResolvedValue({ departmentName: ' finance ', needsReview: false, confidence: 0.9, reason: 'Invoice', entities: {} });
    await service.classify('user-1', 'workspace-1', 'message-1');
    expect(prisma.inboxMessage.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ departmentId: 'finance-id' }) }));
  });

  it('moves low-confidence results to review', async () => {
    provider.classify.mockResolvedValue({ departmentName: 'Finance', needsReview: false, confidence: 0.5, reason: 'Unclear', entities: {} });
    await service.classify('user-1', 'workspace-1', 'message-1');
    expect(prisma.inboxMessage.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: MessageStatus.NEEDS_REVIEW }) }));
  });

  it.each([
    ['Please quote the price of two apartments.', 'Sales'],
    ['Please send the invoice and receipt for my payment.', 'Finance'],
    ['Your installment is overdue. Please arrange payment.', 'Recovery'],
    ['The lift is broken and my complaint remains unresolved.', 'Customer Service & Complaints'],
    ['Can we run an advertising campaign to generate leads?', 'Marketing & Leads'],
    ['How do I transfer my property file and collect possession?', 'File Transfer & Possession'],
  ])('routes %s to %s and preserves confidence and reason', async (content, departmentName) => {
    prisma.inboxMessage.findFirst.mockResolvedValue({ ...message, content });
    prisma.department.findMany.mockResolvedValue(allowedDepartments.map((name) => ({ id: name, name })));
    provider.classify.mockResolvedValue({ departmentName, confidence: 0.9, needsReview: false, reason: 'Clear request', entities: {} });
    await service.classify('user-1', 'workspace-1', 'message-1');
    expect(provider.classify).toHaveBeenCalledWith(expect.objectContaining({ content }), allowedDepartments);
    expect(prisma.inboxMessage.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ departmentId: departmentName, classificationConfidence: 0.9, classificationReason: 'Clear request', status: MessageStatus.CLASSIFIED }),
    }));
    expect(buildClassificationPrompt({ content }, allowedDepartments)).toContain(departmentName);
  });

  it('routes ambiguous messages to review even when the model reports high confidence', async () => {
    prisma.inboxMessage.findFirst.mockResolvedValue({ ...message, content: 'Please help with my file or payment, I am not sure which team.' });
    provider.classify.mockResolvedValue({ departmentName: 'Finance', confidence: 0.9, needsReview: true, reason: 'Intent unclear', entities: {} });
    await service.classify('user-1', 'workspace-1', 'message-1');
    expect(prisma.inboxMessage.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ status: MessageStatus.NEEDS_REVIEW, classificationReason: 'Intent unclear' }),
    }));
  });

  it('only offers active workspace departments and rejects an inactive choice', async () => {
    prisma.department.findMany.mockResolvedValue([{ id: 'finance-id', name: 'Finance' }]);
    provider.classify.mockResolvedValue({ departmentName: 'Sales', confidence: 0.9, needsReview: false, reason: 'Quote', entities: {} });
    await expect(service.classify('user-1', 'workspace-1', 'message-1')).rejects.toBeInstanceOf(BadGatewayException);
    expect(prisma.department.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { workspaceId: 'workspace-1', isActive: true } }));
    expect(provider.classify).toHaveBeenCalledWith(expect.any(Object), ['Finance']);
    expect(buildClassificationPrompt({ content: 'Quote' }, ['Finance'])).not.toContain('- Sales:');
    expect(prisma.inboxMessage.update).not.toHaveBeenCalled();
  });

  it('does not call the provider without supported active departments', async () => {
    prisma.department.findMany.mockResolvedValue([]);
    await expect(service.classify('user-1', 'workspace-1', 'message-1')).rejects.toBeInstanceOf(BadGatewayException);
    expect(provider.classify).not.toHaveBeenCalled();
  });

  it('rejects departments unavailable in the workspace', async () => {
    provider.classify.mockResolvedValue({ departmentName: 'Not a department', needsReview: false, confidence: 0.9, reason: 'x', entities: {} });
    await expect(service.classify('user-1', 'workspace-1', 'message-1')).rejects.toBeInstanceOf(BadGatewayException);
  });

  it('returns not found for missing or cross-workspace messages', async () => {
    prisma.inboxMessage.findFirst.mockResolvedValue(null);
    await expect(service.classify('user-1', 'workspace-1', 'message-1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('does not call provider for inactive workspace members', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue(null);
    await expect(service.classify('user-1', 'workspace-1', 'message-1')).rejects.toBeInstanceOf(NotFoundException);
    expect(provider.classify).not.toHaveBeenCalled();
  });

  it('rejects malformed provider output', async () => {
    provider.classify.mockResolvedValue({ departmentName: 'Finance', needsReview: false, confidence: 1.4, reason: '', entities: [] });
    await expect(service.classify('user-1', 'workspace-1', 'message-1')).rejects.toBeInstanceOf(BadGatewayException);
  });

  it('fences classification persistence with the active processing lease', async () => {
    const jobUpdate = jest.fn().mockResolvedValue({ count: 1 });
    prisma.$transaction.mockImplementation((callback: any) => callback({ inboxMessage: prisma.inboxMessage, messageActivity: { create: jest.fn() }, messageProcessingJob: { updateMany: jobUpdate } }));
    await service.classify(null, 'workspace-1', 'message-1', { jobId: 'job-1', leaseToken: 'lease-1', leaseMs: 60_000 });
    expect(jobUpdate).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: 'job-1', workspaceId: 'workspace-1', messageId: 'message-1', leaseToken: 'lease-1' }) }));
  });

  it('does not save classification after its processing lease was lost', async () => {
    const jobUpdate = jest.fn().mockResolvedValue({ count: 0 });
    prisma.$transaction.mockImplementation((callback: any) => callback({ inboxMessage: prisma.inboxMessage, messageActivity: { create: jest.fn() }, messageProcessingJob: { updateMany: jobUpdate } }));
    await expect(service.classify(null, 'workspace-1', 'message-1', { jobId: 'job-1', leaseToken: 'stale', leaseMs: 60_000 })).rejects.toThrow('Processing lease was lost');
    expect(prisma.inboxMessage.update).not.toHaveBeenCalled();
  });

  it('does not call Ollama when the processing lease is already stale', async () => {
    prisma.messageProcessingJob.findFirst.mockResolvedValueOnce(null);
    await expect(service.classify(null, 'workspace-1', 'message-1', { jobId: 'job-1', leaseToken: 'stale', leaseMs: 60_000 })).rejects.toThrow('Processing lease was lost');
    expect(provider.classify).not.toHaveBeenCalled();
  });

  it('propagates provider unavailability without exposing internals', async () => {
    provider.classify.mockRejectedValue(new Error('private network detail'));
    await expect(service.classify('user-1', 'workspace-1', 'message-1')).rejects.toThrow('Classification provider is unavailable');
  });
});
