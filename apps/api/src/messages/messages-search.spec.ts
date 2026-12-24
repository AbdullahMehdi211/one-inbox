import { BadRequestException, NotFoundException } from '@nestjs/common';
import { MessageProcessingStatus, MessageSource, MessageStatus, Prisma } from '@prisma/client';
import { MessagesService } from './messages.service';
import { InboxView, ListMessagesQueryDto } from './dto/list-messages-query.dto';

describe('MessagesService inbox query engine', () => {
  let prisma: any;
  let service: MessagesService;
  const row = {
    id: 'message-1', source: MessageSource.EMAIL, type: 'TEXT', sender: 'customer@example.test', subject: 'Invoice',
    content: 'Please explain the invoice', externalId: 'email-1', status: MessageStatus.NEEDS_REVIEW,
    classificationConfidence: 0.65, departmentId: 'department-1', assignedToId: null,
    receivedAt: new Date('2026-12-22T10:00:00.000Z'), createdAt: new Date('2026-12-22T10:00:00.000Z'),
    department: { id: 'department-1', name: 'Finance' }, assignedTo: null,
    processingJob: { status: MessageProcessingStatus.COMPLETED },
  };

  beforeEach(() => {
    prisma = {
      workspaceMember: { findUnique: jest.fn().mockResolvedValue({ status: 'ACTIVE' }) },
      inboxMessage: { findMany: jest.fn().mockResolvedValue([row]), count: jest.fn().mockResolvedValue(1) },
      $transaction: jest.fn((operations) => Promise.all(operations)),
    };
    service = new MessagesService(prisma, {} as any, {} as any, {} as any);
  });

  it('searches case-insensitively across content, sender, subject, and external ID in the database', async () => {
    const result = await service.findAll('user-1', 'workspace-1', { search: '  invoice  ' } as ListMessagesQueryDto);
    const args = prisma.inboxMessage.findMany.mock.calls[0][0];
    expect(args.where.workspaceId).toBe('workspace-1');
    expect(args.where.OR).toEqual([
      { content: { contains: 'invoice', mode: 'insensitive' } },
      { sender: { contains: 'invoice', mode: 'insensitive' } },
      { subject: { contains: 'invoice', mode: 'insensitive' } },
      { externalId: { contains: 'invoice', mode: 'insensitive' } },
    ]);
    expect(result.data[0]).toMatchObject({ id: 'message-1', processing: { status: MessageProcessingStatus.COMPLETED } });
    expect(result.data[0]).not.toHaveProperty('rawPayload');
    expect(result.pagination).toEqual({ page: 1, limit: 20, total: 1, totalPages: 1, hasNextPage: false, hasPreviousPage: false });
  });

  it('combines source, status, department, processing, assigned user, dates, and confidence filters', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValueOnce({ status: 'ACTIVE' }).mockResolvedValueOnce({ status: 'ACTIVE' });
    await service.findAll('user-1', 'workspace-1', {
      source: MessageSource.EMAIL, status: MessageStatus.NEEDS_REVIEW, departmentId: 'department-1',
      processingStatus: MessageProcessingStatus.COMPLETED, assignedToId: 'agent-1',
      dateFrom: '2026-12-01', dateTo: '2026-12-22', minConfidence: 0.4, maxConfidence: 0.8,
    } as ListMessagesQueryDto);
    const where = prisma.inboxMessage.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      workspaceId: 'workspace-1', source: MessageSource.EMAIL, status: MessageStatus.NEEDS_REVIEW,
      departmentId: 'department-1', assignedToId: 'agent-1',
      processingJob: { is: { status: MessageProcessingStatus.COMPLETED, workspaceId: 'workspace-1' } },
      classificationConfidence: { gte: 0.4, lte: 0.8 },
    });
    expect(where.department.is.workspaceId).toBe('workspace-1');
    expect(where.assignedTo.is.memberships.some).toEqual({ workspaceId: 'workspace-1', status: 'ACTIVE' });
    expect(where.receivedAt.gte).toEqual(new Date('2026-12-01'));
    expect(where.receivedAt.lte.toISOString()).toBe('2026-12-22T23:59:59.999Z');
  });

  it('supports inbox views and derives my_assigned from the authenticated identity', async () => {
    await service.findAll('jwt-user', 'workspace-1', { view: InboxView.MY_ASSIGNED } as ListMessagesQueryDto);
    expect(prisma.inboxMessage.findMany.mock.calls[0][0].where).toMatchObject({ workspaceId: 'workspace-1', assignedToId: 'jwt-user' });
    await service.findAll('jwt-user', 'workspace-1', { view: InboxView.UNASSIGNED } as ListMessagesQueryDto);
    expect(prisma.inboxMessage.findMany.mock.calls[1][0].where.assignedToId).toBeNull();
    await service.findAll('jwt-user', 'workspace-1', { view: InboxView.NEEDS_REVIEW } as ListMessagesQueryDto);
    expect(prisma.inboxMessage.findMany.mock.calls[2][0].where.status).toBe(MessageStatus.NEEDS_REVIEW);
    await service.findAll('jwt-user', 'workspace-1', { view: InboxView.CONFIRMED } as ListMessagesQueryDto);
    expect(prisma.inboxMessage.findMany.mock.calls[3][0].where.status).toBe(MessageStatus.CONFIRMED);
    await service.findAll('jwt-user', 'workspace-1', { view: InboxView.FAILED_PROCESSING } as ListMessagesQueryDto);
    expect(prisma.inboxMessage.findMany.mock.calls[4][0].where.processingJob.is.status).toBe(MessageProcessingStatus.FAILED);
  });

  it('rejects conflicting view filters and invalid ranges', async () => {
    await expect(service.findAll('u', 'w', { view: InboxView.MY_ASSIGNED, assignedToId: 'other-user' } as ListMessagesQueryDto)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.findAll('u', 'w', { view: InboxView.CONFIRMED, status: MessageStatus.REJECTED } as ListMessagesQueryDto)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.findAll('u', 'w', { view: InboxView.FAILED_PROCESSING, processingStatus: MessageProcessingStatus.PENDING } as ListMessagesQueryDto)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.findAll('u', 'w', { dateFrom: '2026-12-23', dateTo: '2026-12-22' } as ListMessagesQueryDto)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.findAll('u', 'w', { minConfidence: 0.9, maxConfidence: 0.2 } as ListMessagesQueryDto)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('applies stable ascending or descending pagination and identical count filters', async () => {
    await service.findAll('u', 'w', { page: 3, limit: 10, sortBy: 'createdAt', sortOrder: 'asc', status: MessageStatus.RECEIVED } as ListMessagesQueryDto);
    const findArgs = prisma.inboxMessage.findMany.mock.calls[0][0];
    const countArgs = prisma.inboxMessage.count.mock.calls[0][0];
    expect(findArgs.skip).toBe(20);
    expect(findArgs.take).toBe(10);
    expect(findArgs.orderBy).toEqual([{ createdAt: 'asc' }, { id: 'asc' }]);
    expect(countArgs.where).toEqual(findArgs.where);
    expect(prisma.$transaction.mock.calls[0][1]).toEqual({ isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  });

  it('does not query another workspace and rejects assigned-user filters outside the current workspace', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValueOnce(null);
    await expect(service.findAll('user-1', 'workspace-other', {} as ListMessagesQueryDto)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.inboxMessage.findMany).not.toHaveBeenCalled();
    prisma.workspaceMember.findUnique.mockResolvedValueOnce({ status: 'ACTIVE' }).mockResolvedValueOnce(null);
    await expect(service.findAll('user-1', 'workspace-1', { assignedToId: 'external-user' } as ListMessagesQueryDto)).rejects.toBeInstanceOf(NotFoundException);
  });
});
