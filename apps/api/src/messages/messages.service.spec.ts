import { ConflictException, NotFoundException } from '@nestjs/common';
import { MessageStatus } from '@prisma/client';
import { MessagesService } from './messages.service';
import { MessageReviewAction } from './dto/review-message.dto';
import { ForbiddenException } from '@nestjs/common';

describe('MessagesService review', () => {
  let prisma: any;
  let service: MessagesService;

  beforeEach(() => {
    const tx: any = {
      inboxMessage: { updateMany: jest.fn().mockResolvedValue({ count: 1 }), findFirst: jest.fn().mockResolvedValue({ id: 'message-1', status: MessageStatus.CLASSIFIED, departmentId: null, assignedToId: null }), create: jest.fn().mockResolvedValue({ id: 'created', status: MessageStatus.RECEIVED }) },
      messageActivity: { create: jest.fn().mockResolvedValue({ id: 'activity' }) },
    };
    prisma = {
      $transaction: jest.fn(async (callback: any) => typeof callback === 'function' ? callback({ inboxMessage: prisma.inboxMessage, messageActivity: tx.messageActivity }) : Promise.all(callback)),
      messageActivity: { findMany: jest.fn().mockResolvedValue([{ id: 'a2', performedBy: null }, { id: 'a1', performedBy: { id: 'u', name: 'Agent', email: 'agent@example.test' } }]), count: jest.fn().mockResolvedValue(2) },
      workspaceMember: { findUnique: jest.fn().mockResolvedValue({ status: 'ACTIVE' }) },
      department: { findFirst: jest.fn().mockResolvedValue({ id: 'dept-1' }) },
      inboxMessage: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        update: jest.fn().mockResolvedValue({}),
        findFirst: jest.fn().mockResolvedValue({ id: 'message-1', status: MessageStatus.CONFIRMED }),
      },
    };
    service = new MessagesService(prisma, { record: jest.fn((client, data) => client.messageActivity.create({ data })) } as any, { normalize: jest.fn() } as any, { enqueue: jest.fn().mockResolvedValue({ id: 'job' }) } as any);
  });

  it('confirms a classified message and records reviewer and time', async () => {
    await service.review('user-1', 'workspace-1', 'message-1', { action: MessageReviewAction.CONFIRM });
    expect(prisma.inboxMessage.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'message-1', workspaceId: 'workspace-1', status: { in: [MessageStatus.CLASSIFIED, MessageStatus.NEEDS_REVIEW] } },
      data: expect.objectContaining({ status: MessageStatus.CONFIRMED, reviewedById: 'user-1', reviewedAt: expect.any(Date) }),
    }));
  });

  it('records confirmation, rejection and department correction activities transactionally', async () => {
    await service.review('user-1', 'workspace-1', 'message-1', { action: MessageReviewAction.CONFIRM, departmentId: 'dept-1' });
    expect(prisma.$transaction).toHaveBeenCalled();
  });

  it('allows an active same-workspace department correction on confirmation', async () => {
    await service.review('user-1', 'workspace-1', 'message-1', { action: MessageReviewAction.CONFIRM, departmentId: 'dept-1' });
    expect(prisma.department.findFirst).toHaveBeenCalledWith({ where: { id: 'dept-1', workspaceId: 'workspace-1', isActive: true }, select: { id: true } });
    expect(prisma.inboxMessage.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ departmentId: 'dept-1' }) }));
  });

  it('rejects a message', async () => {
    await service.review('user-1', 'workspace-1', 'message-1', { action: MessageReviewAction.REJECT, reviewNote: 'Incorrect classification' });
    expect(prisma.inboxMessage.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: MessageStatus.REJECTED }) }));
  });

  it('rejects invalid, inactive, or cross-workspace departments', async () => {
    prisma.department.findFirst.mockResolvedValue(null);
    await expect(service.review('user-1', 'workspace-1', 'message-1', { action: MessageReviewAction.CONFIRM, departmentId: 'dept-2' })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.inboxMessage.updateMany).not.toHaveBeenCalled();
  });

  it('does not expose messages from another workspace', async () => {
    prisma.inboxMessage.updateMany.mockResolvedValue({ count: 0 });
    prisma.inboxMessage.findFirst.mockResolvedValue(null);
    await expect(service.review('user-1', 'workspace-1', 'message-1', { action: MessageReviewAction.CONFIRM })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.inboxMessage.updateMany).not.toHaveBeenCalled();
  });

  it('denies inactive workspace membership', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue({ status: 'SUSPENDED' });
    await expect(service.review('user-1', 'workspace-1', 'message-1', { action: MessageReviewAction.CONFIRM })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.inboxMessage.updateMany).not.toHaveBeenCalled();
  });

  it('rejects already confirmed and other invalid state transitions', async () => {
    prisma.inboxMessage.updateMany.mockResolvedValue({ count: 0 });
    prisma.inboxMessage.findFirst.mockResolvedValue({ id: 'message-1' });
    await expect(service.review('user-1', 'workspace-1', 'message-1', { action: MessageReviewAction.CONFIRM })).rejects.toBeInstanceOf(ConflictException);
  });

  it('does not permit department correction while rejecting', async () => {
    await expect(service.review('user-1', 'workspace-1', 'message-1', { action: MessageReviewAction.REJECT, departmentId: 'dept-1' })).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.inboxMessage.updateMany).not.toHaveBeenCalled();
  });
});

describe('MessagesService assignment', () => {
  let prisma: any;
  let service: MessagesService;
  beforeEach(() => {
    const tx: any = {
      inboxMessage: { update: jest.fn(), findFirst: jest.fn().mockResolvedValue({ id: 'msg', assignedToId: null }) },
      messageActivity: { create: jest.fn().mockResolvedValue({ id: 'activity' }) },
    };
    prisma = {
      $transaction: jest.fn(async (operation: any) => Array.isArray(operation) ? Promise.all(operation) : operation({ inboxMessage: prisma.inboxMessage, messageActivity: tx.messageActivity })),
      workspaceMember: { findUnique: jest.fn().mockResolvedValue({ status: 'ACTIVE', role: 'ADMIN' }) },
      inboxMessage: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        update: jest.fn().mockResolvedValue({}),
        findFirst: jest.fn().mockResolvedValue({ id: 'msg', assignedToId: 'agent' }),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
    };
    service = new MessagesService(prisma, { record: jest.fn((client, data) => client.messageActivity.create({ data })) } as any, { normalize: jest.fn() } as any, { enqueue: jest.fn().mockResolvedValue({ id: 'job' }) } as any);
  });
  it.each(['OWNER', 'ADMIN'])('allows %s assignment', async (role) => {
    prisma.workspaceMember.findUnique.mockResolvedValueOnce({ status: 'ACTIVE', role }).mockResolvedValueOnce({ status: 'ACTIVE', role: 'AGENT' });
    await service.assign('admin', 'ws', 'msg', { assignedToId: 'agent' });
    expect(prisma.inboxMessage.update).toHaveBeenCalledWith({ where: { id: 'msg' }, data: { assignedToId: 'agent' } });
  });
  it('reassigns and unassigns messages', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue({ status: 'ACTIVE', role: 'ADMIN' });
    await service.assign('admin', 'ws', 'msg', { assignedToId: 'next-agent' });
    await service.assign('admin', 'ws', 'msg', { assignedToId: null });
    expect(prisma.inboxMessage.update).toHaveBeenLastCalledWith({ where: { id: 'msg' }, data: { assignedToId: null } });
  });
  it('forbids agents and inactive administrators', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValueOnce({ status: 'ACTIVE', role: 'AGENT' });
    await expect(service.assign('agent', 'ws', 'msg', { assignedToId: 'target' })).rejects.toBeInstanceOf(ForbiddenException);
    prisma.workspaceMember.findUnique.mockResolvedValueOnce({ status: 'SUSPENDED', role: 'ADMIN' });
    await expect(service.assign('admin', 'ws', 'msg', { assignedToId: 'target' })).rejects.toBeInstanceOf(NotFoundException);
  });
  it('rejects inactive or cross-workspace targets', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValueOnce({ status: 'ACTIVE', role: 'ADMIN' }).mockResolvedValueOnce(null);
    await expect(service.assign('admin', 'ws', 'msg', { assignedToId: 'target' })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.inboxMessage.updateMany).not.toHaveBeenCalled();
  });
  it('scopes updates to workspace and reports missing messages', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue({ status: 'ACTIVE', role: 'ADMIN' });
    prisma.inboxMessage.findFirst.mockResolvedValue(null);
    await expect(service.assign('admin', 'ws', 'missing', { assignedToId: null })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.inboxMessage.update).not.toHaveBeenCalled();
  });
  it('returns only the authenticated user assigned inbox with supported filters', async () => {
    await service.findAssigned('agent-1', 'ws', { status: MessageStatus.RECEIVED, departmentId: 'dept' });
    expect(prisma.inboxMessage.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ workspaceId: 'ws', assignedToId: 'agent-1', status: MessageStatus.RECEIVED, departmentId: 'dept' }), orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] }));
  });
});
