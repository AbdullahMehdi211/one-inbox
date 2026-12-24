import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { MessageActivityAction, MessageProcessingStatus, MessageStatus, MessageSource, MessageType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { InboxView, ListMessagesQueryDto } from './dto/list-messages-query.dto';
import { MessageReviewAction, ReviewMessageDto } from './dto/review-message.dto';
import { AssignMessageDto } from './dto/assign-message.dto';
import { MessageActivityService } from './activity/message-activity.service';
import { ListMessageActivitiesQueryDto } from './dto/list-message-activities-query.dto';
import { MessageIngestionService } from './ingestion/message-ingestion.service';
import { ProcessingJobsService } from './processing/processing-jobs.service';

@Injectable()
export class MessagesService {
  constructor(private readonly prisma: PrismaService, private readonly activities: MessageActivityService, private readonly ingestion: MessageIngestionService, private readonly processingJobs: ProcessingJobsService) {}

  private async assertWorkspaceMembership(userId: string, workspaceId: string) {
    const membership = await this.prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId, workspaceId } } });
    if (!membership || membership.status !== 'ACTIVE') throw new NotFoundException('Workspace not found');
  }

  async findActivities(userId: string, workspaceId: string, messageId: string, query: ListMessageActivitiesQueryDto) {
    await this.assertWorkspaceMembership(userId, workspaceId);
    const message = await this.prisma.inboxMessage.findFirst({ where: { id: messageId, workspaceId }, select: { id: true } });
    if (!message) throw new NotFoundException('Message not found');
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where = { workspaceId, messageId };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.messageActivity.findMany({ where, include: { performedBy: { select: { id: true, name: true, email: true } } }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      this.prisma.messageActivity.count({ where }),
    ]);
    return { data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async findAll(userId: string, workspaceId: string, query: ListMessagesQueryDto) {
    return this.queryInbox(userId, workspaceId, query);
  }

  async findAssigned(userId: string, workspaceId: string, query: ListMessagesQueryDto) {
    return this.queryInbox(userId, workspaceId, query, InboxView.MY_ASSIGNED);
  }

  private async queryInbox(userId: string, workspaceId: string, query: ListMessagesQueryDto, forcedView?: InboxView) {
    await this.assertWorkspaceMembership(userId, workspaceId);
    if (forcedView && query.view && query.view !== forcedView) throw new BadRequestException('The requested inbox view conflicts with this endpoint');
    const view = forcedView ?? query.view ?? InboxView.ALL;
    const search = query.search?.trim();
    const dateFrom = query.dateFrom ? new Date(query.dateFrom) : undefined;
    const dateTo = query.dateTo ? new Date(query.dateTo) : undefined;
    if (dateTo && /^\d{4}-\d{2}-\d{2}$/.test(query.dateTo!)) dateTo.setUTCHours(23, 59, 59, 999);
    if (dateFrom && dateTo && dateFrom.getTime() > dateTo.getTime()) {
      throw new BadRequestException('dateFrom must be earlier than or equal to dateTo');
    }
    if (query.minConfidence !== undefined && query.maxConfidence !== undefined && query.minConfidence > query.maxConfidence) {
      throw new BadRequestException('minConfidence must be less than or equal to maxConfidence');
    }
    if (query.assignedToId && view === InboxView.MY_ASSIGNED && query.assignedToId !== userId) {
      throw new BadRequestException('my_assigned cannot be filtered to another user');
    }
    if (query.assignedToId && view === InboxView.UNASSIGNED) {
      throw new BadRequestException('unassigned cannot be combined with assignedToId');
    }
    if (view === InboxView.NEEDS_REVIEW && query.status && query.status !== MessageStatus.NEEDS_REVIEW) {
      throw new BadRequestException('needs_review conflicts with the requested status');
    }
    if (view === InboxView.CONFIRMED && query.status && query.status !== MessageStatus.CONFIRMED) {
      throw new BadRequestException('confirmed conflicts with the requested status');
    }
    if (view === InboxView.FAILED_PROCESSING && query.processingStatus && query.processingStatus !== MessageProcessingStatus.FAILED) {
      throw new BadRequestException('failed_processing conflicts with the requested processingStatus');
    }

    const where: Prisma.InboxMessageWhereInput = { workspaceId };
    if (search) {
      where.OR = [
        { content: { contains: search, mode: 'insensitive' } },
        { sender: { contains: search, mode: 'insensitive' } },
        { subject: { contains: search, mode: 'insensitive' } },
        { externalId: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (query.departmentId) {
      where.departmentId = query.departmentId;
      where.department = { is: { workspaceId } };
    }
    if (query.source) where.source = query.source;
    if (query.status) where.status = query.status;
    if (query.processingStatus) where.processingJob = { is: { status: query.processingStatus, workspaceId } };
    if (query.assignedToId) {
      const targetMembership = await this.prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId: query.assignedToId, workspaceId } }, select: { status: true } });
      if (!targetMembership || targetMembership.status !== 'ACTIVE') throw new NotFoundException('Active workspace member not found');
    }
    const assignedToId = view === InboxView.MY_ASSIGNED ? userId : query.assignedToId;
    if (assignedToId) {
      where.assignedToId = assignedToId;
      where.assignedTo = { is: { memberships: { some: { workspaceId, status: 'ACTIVE' } } } };
    }
    switch (view) {
      case InboxView.UNASSIGNED:
        where.assignedToId = null;
        break;
      case InboxView.NEEDS_REVIEW:
        where.status = MessageStatus.NEEDS_REVIEW;
        break;
      case InboxView.CONFIRMED:
        where.status = MessageStatus.CONFIRMED;
        break;
      case InboxView.FAILED_PROCESSING:
        where.processingJob = { is: { status: MessageProcessingStatus.FAILED, workspaceId } };
        break;
    }
    if (dateFrom || dateTo) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (dateFrom) dateFilter.gte = dateFrom;
      if (dateTo) dateFilter.lte = dateTo;
      where.receivedAt = dateFilter;
    }
    if (query.minConfidence !== undefined || query.maxConfidence !== undefined) {
      where.classificationConfidence = { ...(query.minConfidence !== undefined ? { gte: query.minConfidence } : {}), ...(query.maxConfidence !== undefined ? { lte: query.maxConfidence } : {}) };
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const sortOrder = query.sortOrder ?? 'desc';
    const skip = (page - 1) * limit;
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.inboxMessage.findMany({
        where,
        select: {
          id: true, source: true, type: true, sender: true, subject: true, content: true, externalId: true,
          status: true, classificationConfidence: true, departmentId: true, assignedToId: true,
          receivedAt: true, createdAt: true,
          department: { select: { id: true, name: true } },
          assignedTo: { select: { id: true, name: true, email: true } },
          processingJob: { select: { status: true } },
        },
        orderBy: [{ createdAt: sortOrder }, { id: sortOrder }],
        skip,
        take: limit,
      }),
      this.prisma.inboxMessage.count({ where }),
    ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    const totalPages = Math.ceil(total / limit);
    return {
      data: rows.map(({ processingJob, ...message }) => ({ ...message, processing: processingJob })),
      pagination: { page, limit, total, totalPages, hasNextPage: page < totalPages, hasPreviousPage: page > 1 && total > 0 },
    };
  }

  async findOne(userId: string, workspaceId: string, messageId: string) {
    await this.assertWorkspaceMembership(userId, workspaceId);
    const message = await this.prisma.inboxMessage.findFirst({
      where: { id: messageId, workspaceId },
      select: {
        id: true, workspaceId: true, departmentId: true, source: true, type: true, status: true,
        sender: true, subject: true, content: true, externalId: true, classificationConfidence: true,
        classificationReason: true, assignedToId: true, reviewedById: true, receivedAt: true,
        reviewedAt: true, createdAt: true, updatedAt: true,
        department: { select: { id: true, name: true } },
        assignedTo: { select: { id: true, name: true, email: true } },
      },
    });
    if (!message) throw new NotFoundException('Message not found');
    return message;
  }

  async assign(userId: string, workspaceId: string, messageId: string, dto: AssignMessageDto) {
    const membership = await this.prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId, workspaceId } } });
    if (!membership || membership.status !== 'ACTIVE') throw new NotFoundException('Workspace not found');
    if (membership.role !== 'OWNER' && membership.role !== 'ADMIN') throw new ForbiddenException('You do not have permission to assign messages');
    if (dto.assignedToId !== null) {
      const assignee = await this.prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId: dto.assignedToId, workspaceId } } });
      if (!assignee || assignee.status !== 'ACTIVE') throw new NotFoundException('Active workspace member not found');
    }
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.inboxMessage.findFirst({ where: { id: messageId, workspaceId } });
      if (!current) throw new NotFoundException('Message not found');
      await tx.inboxMessage.update({ where: { id: current.id }, data: { assignedToId: dto.assignedToId } });
      const action = dto.assignedToId === null ? MessageActivityAction.UNASSIGNED : current.assignedToId ? MessageActivityAction.REASSIGNED : MessageActivityAction.ASSIGNED;
      await this.activities.record(tx, { workspaceId, messageId, performedById: userId, action, description: action, metadata: { previousAssigneeId: current.assignedToId, newAssigneeId: dto.assignedToId } });
      return tx.inboxMessage.findFirst({ where: { id: messageId, workspaceId }, include: { department: { select: { id: true, name: true } }, assignedTo: { select: { id: true, name: true, email: true } } } });
    });
  }

  async review(userId: string, workspaceId: string, messageId: string, dto: ReviewMessageDto) {
    await this.assertWorkspaceMembership(userId, workspaceId);
    if (dto.action === MessageReviewAction.REJECT && dto.departmentId) throw new ConflictException('Department correction is only allowed when confirming');
    if (dto.departmentId) {
      const department = await this.prisma.department.findFirst({ where: { id: dto.departmentId, workspaceId, isActive: true }, select: { id: true } });
      if (!department) throw new NotFoundException('Active department not found in this workspace');
    }
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.inboxMessage.findFirst({ where: { id: messageId, workspaceId } });
      if (!current) throw new NotFoundException('Message not found');
      const status = dto.action === MessageReviewAction.CONFIRM ? MessageStatus.CONFIRMED : MessageStatus.REJECTED;
      const update = await tx.inboxMessage.updateMany({ where: { id: messageId, workspaceId, status: { in: [MessageStatus.CLASSIFIED, MessageStatus.NEEDS_REVIEW] } }, data: { status, ...(dto.departmentId ? { departmentId: dto.departmentId } : {}), reviewedById: userId, reviewedAt: new Date() } });
      if (!update.count) throw new ConflictException('Message is not in a reviewable state');
      const action = dto.action === MessageReviewAction.CONFIRM ? MessageActivityAction.CONFIRMED : MessageActivityAction.REJECTED;
      await this.activities.record(tx, { workspaceId, messageId, performedById: userId, action, description: action, metadata: { previousStatus: current.status, resultingStatus: status, previousDepartmentId: current.departmentId, newDepartmentId: dto.departmentId ?? current.departmentId, ...(dto.reviewNote?.trim() ? { reviewNote: dto.reviewNote.trim() } : {}) } });
      if (dto.departmentId && dto.departmentId !== current.departmentId) await this.activities.record(tx, { workspaceId, messageId, performedById: userId, action: MessageActivityAction.DEPARTMENT_CHANGED, description: 'Message department changed during review', metadata: { previousDepartmentId: current.departmentId, newDepartmentId: dto.departmentId } });
      return tx.inboxMessage.findFirst({ where: { id: messageId, workspaceId }, include: { department: { select: { id: true, name: true } } } });
    });
  }

  async create(userId: string, workspaceId: string, dto: CreateMessageDto) {
    const membership = await this.prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId, workspaceId } } });
    if (!membership || membership.status !== 'ACTIVE') throw new NotFoundException('Workspace not found');
    if (dto.departmentId) {
      const department = await this.prisma.department.findFirst({ where: { id: dto.departmentId, workspaceId, isActive: true } });
      if (!department) throw new NotFoundException('Active department not found in this workspace');
    }
    const normalized = this.ingestion.normalize(dto);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const message = await tx.inboxMessage.create({ data: { workspaceId, departmentId: dto.departmentId ?? null, source: normalized.source, type: normalized.type, status: MessageStatus.RECEIVED, sender: normalized.sender, subject: normalized.subject, content: normalized.content, mediaUrl: dto.mediaUrl, externalId: normalized.externalId, receivedAt: normalized.receivedAt, rawPayload: normalized.metadata }, include: { department: { select: { id: true, name: true } } } });
        await this.activities.record(tx, { workspaceId, messageId: message.id, performedById: userId, action: MessageActivityAction.CREATED, description: 'Message created', metadata: { source: normalized.source, type: normalized.type, externalId: normalized.externalId } });
        await this.processingJobs.enqueue(tx, workspaceId, message.id);
        return { message: 'Inbox message created successfully', data: message };
      });
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002' && normalized.externalId) throw new ConflictException('A message with this external ID already exists for this source and workspace');
      throw error;
    }
  }
}
