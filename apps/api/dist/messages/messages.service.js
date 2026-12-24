"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MessagesService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const list_messages_query_dto_1 = require("./dto/list-messages-query.dto");
const review_message_dto_1 = require("./dto/review-message.dto");
const message_activity_service_1 = require("./activity/message-activity.service");
const message_ingestion_service_1 = require("./ingestion/message-ingestion.service");
const processing_jobs_service_1 = require("./processing/processing-jobs.service");
let MessagesService = class MessagesService {
    prisma;
    activities;
    ingestion;
    processingJobs;
    constructor(prisma, activities, ingestion, processingJobs) {
        this.prisma = prisma;
        this.activities = activities;
        this.ingestion = ingestion;
        this.processingJobs = processingJobs;
    }
    async assertWorkspaceMembership(userId, workspaceId) {
        const membership = await this.prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId, workspaceId } } });
        if (!membership || membership.status !== 'ACTIVE')
            throw new common_1.NotFoundException('Workspace not found');
    }
    async findActivities(userId, workspaceId, messageId, query) {
        await this.assertWorkspaceMembership(userId, workspaceId);
        const message = await this.prisma.inboxMessage.findFirst({ where: { id: messageId, workspaceId }, select: { id: true } });
        if (!message)
            throw new common_1.NotFoundException('Message not found');
        const page = query.page ?? 1;
        const limit = query.limit ?? 20;
        const where = { workspaceId, messageId };
        const [data, total] = await this.prisma.$transaction([
            this.prisma.messageActivity.findMany({ where, include: { performedBy: { select: { id: true, name: true, email: true } } }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
            this.prisma.messageActivity.count({ where }),
        ]);
        return { data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
    }
    async findAll(userId, workspaceId, query) {
        return this.queryInbox(userId, workspaceId, query);
    }
    async findAssigned(userId, workspaceId, query) {
        return this.queryInbox(userId, workspaceId, query, list_messages_query_dto_1.InboxView.MY_ASSIGNED);
    }
    async queryInbox(userId, workspaceId, query, forcedView) {
        await this.assertWorkspaceMembership(userId, workspaceId);
        if (forcedView && query.view && query.view !== forcedView)
            throw new common_1.BadRequestException('The requested inbox view conflicts with this endpoint');
        const view = forcedView ?? query.view ?? list_messages_query_dto_1.InboxView.ALL;
        const search = query.search?.trim();
        const dateFrom = query.dateFrom ? new Date(query.dateFrom) : undefined;
        const dateTo = query.dateTo ? new Date(query.dateTo) : undefined;
        if (dateTo && /^\d{4}-\d{2}-\d{2}$/.test(query.dateTo))
            dateTo.setUTCHours(23, 59, 59, 999);
        if (dateFrom && dateTo && dateFrom.getTime() > dateTo.getTime()) {
            throw new common_1.BadRequestException('dateFrom must be earlier than or equal to dateTo');
        }
        if (query.minConfidence !== undefined && query.maxConfidence !== undefined && query.minConfidence > query.maxConfidence) {
            throw new common_1.BadRequestException('minConfidence must be less than or equal to maxConfidence');
        }
        if (query.assignedToId && view === list_messages_query_dto_1.InboxView.MY_ASSIGNED && query.assignedToId !== userId) {
            throw new common_1.BadRequestException('my_assigned cannot be filtered to another user');
        }
        if (query.assignedToId && view === list_messages_query_dto_1.InboxView.UNASSIGNED) {
            throw new common_1.BadRequestException('unassigned cannot be combined with assignedToId');
        }
        if (view === list_messages_query_dto_1.InboxView.NEEDS_REVIEW && query.status && query.status !== client_1.MessageStatus.NEEDS_REVIEW) {
            throw new common_1.BadRequestException('needs_review conflicts with the requested status');
        }
        if (view === list_messages_query_dto_1.InboxView.CONFIRMED && query.status && query.status !== client_1.MessageStatus.CONFIRMED) {
            throw new common_1.BadRequestException('confirmed conflicts with the requested status');
        }
        if (view === list_messages_query_dto_1.InboxView.FAILED_PROCESSING && query.processingStatus && query.processingStatus !== client_1.MessageProcessingStatus.FAILED) {
            throw new common_1.BadRequestException('failed_processing conflicts with the requested processingStatus');
        }
        const where = { workspaceId };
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
        if (query.source)
            where.source = query.source;
        if (query.status)
            where.status = query.status;
        if (query.processingStatus)
            where.processingJob = { is: { status: query.processingStatus, workspaceId } };
        if (query.assignedToId) {
            const targetMembership = await this.prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId: query.assignedToId, workspaceId } }, select: { status: true } });
            if (!targetMembership || targetMembership.status !== 'ACTIVE')
                throw new common_1.NotFoundException('Active workspace member not found');
        }
        const assignedToId = view === list_messages_query_dto_1.InboxView.MY_ASSIGNED ? userId : query.assignedToId;
        if (assignedToId) {
            where.assignedToId = assignedToId;
            where.assignedTo = { is: { memberships: { some: { workspaceId, status: 'ACTIVE' } } } };
        }
        switch (view) {
            case list_messages_query_dto_1.InboxView.UNASSIGNED:
                where.assignedToId = null;
                break;
            case list_messages_query_dto_1.InboxView.NEEDS_REVIEW:
                where.status = client_1.MessageStatus.NEEDS_REVIEW;
                break;
            case list_messages_query_dto_1.InboxView.CONFIRMED:
                where.status = client_1.MessageStatus.CONFIRMED;
                break;
            case list_messages_query_dto_1.InboxView.FAILED_PROCESSING:
                where.processingJob = { is: { status: client_1.MessageProcessingStatus.FAILED, workspaceId } };
                break;
        }
        if (dateFrom || dateTo) {
            const dateFilter = {};
            if (dateFrom)
                dateFilter.gte = dateFrom;
            if (dateTo)
                dateFilter.lte = dateTo;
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
        ], { isolationLevel: client_1.Prisma.TransactionIsolationLevel.RepeatableRead });
        const totalPages = Math.ceil(total / limit);
        return {
            data: rows.map(({ processingJob, ...message }) => ({ ...message, processing: processingJob })),
            pagination: { page, limit, total, totalPages, hasNextPage: page < totalPages, hasPreviousPage: page > 1 && total > 0 },
        };
    }
    async findOne(userId, workspaceId, messageId) {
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
        if (!message)
            throw new common_1.NotFoundException('Message not found');
        return message;
    }
    async assign(userId, workspaceId, messageId, dto) {
        const membership = await this.prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId, workspaceId } } });
        if (!membership || membership.status !== 'ACTIVE')
            throw new common_1.NotFoundException('Workspace not found');
        if (membership.role !== 'OWNER' && membership.role !== 'ADMIN')
            throw new common_1.ForbiddenException('You do not have permission to assign messages');
        if (dto.assignedToId !== null) {
            const assignee = await this.prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId: dto.assignedToId, workspaceId } } });
            if (!assignee || assignee.status !== 'ACTIVE')
                throw new common_1.NotFoundException('Active workspace member not found');
        }
        return this.prisma.$transaction(async (tx) => {
            const current = await tx.inboxMessage.findFirst({ where: { id: messageId, workspaceId } });
            if (!current)
                throw new common_1.NotFoundException('Message not found');
            await tx.inboxMessage.update({ where: { id: current.id }, data: { assignedToId: dto.assignedToId } });
            const action = dto.assignedToId === null ? client_1.MessageActivityAction.UNASSIGNED : current.assignedToId ? client_1.MessageActivityAction.REASSIGNED : client_1.MessageActivityAction.ASSIGNED;
            await this.activities.record(tx, { workspaceId, messageId, performedById: userId, action, description: action, metadata: { previousAssigneeId: current.assignedToId, newAssigneeId: dto.assignedToId } });
            return tx.inboxMessage.findFirst({ where: { id: messageId, workspaceId }, include: { department: { select: { id: true, name: true } }, assignedTo: { select: { id: true, name: true, email: true } } } });
        });
    }
    async review(userId, workspaceId, messageId, dto) {
        await this.assertWorkspaceMembership(userId, workspaceId);
        if (dto.action === review_message_dto_1.MessageReviewAction.REJECT && dto.departmentId)
            throw new common_1.ConflictException('Department correction is only allowed when confirming');
        if (dto.departmentId) {
            const department = await this.prisma.department.findFirst({ where: { id: dto.departmentId, workspaceId, isActive: true }, select: { id: true } });
            if (!department)
                throw new common_1.NotFoundException('Active department not found in this workspace');
        }
        return this.prisma.$transaction(async (tx) => {
            const current = await tx.inboxMessage.findFirst({ where: { id: messageId, workspaceId } });
            if (!current)
                throw new common_1.NotFoundException('Message not found');
            const status = dto.action === review_message_dto_1.MessageReviewAction.CONFIRM ? client_1.MessageStatus.CONFIRMED : client_1.MessageStatus.REJECTED;
            const update = await tx.inboxMessage.updateMany({ where: { id: messageId, workspaceId, status: { in: [client_1.MessageStatus.CLASSIFIED, client_1.MessageStatus.NEEDS_REVIEW] } }, data: { status, ...(dto.departmentId ? { departmentId: dto.departmentId } : {}), reviewedById: userId, reviewedAt: new Date() } });
            if (!update.count)
                throw new common_1.ConflictException('Message is not in a reviewable state');
            const action = dto.action === review_message_dto_1.MessageReviewAction.CONFIRM ? client_1.MessageActivityAction.CONFIRMED : client_1.MessageActivityAction.REJECTED;
            await this.activities.record(tx, { workspaceId, messageId, performedById: userId, action, description: action, metadata: { previousStatus: current.status, resultingStatus: status, previousDepartmentId: current.departmentId, newDepartmentId: dto.departmentId ?? current.departmentId, ...(dto.reviewNote?.trim() ? { reviewNote: dto.reviewNote.trim() } : {}) } });
            if (dto.departmentId && dto.departmentId !== current.departmentId)
                await this.activities.record(tx, { workspaceId, messageId, performedById: userId, action: client_1.MessageActivityAction.DEPARTMENT_CHANGED, description: 'Message department changed during review', metadata: { previousDepartmentId: current.departmentId, newDepartmentId: dto.departmentId } });
            return tx.inboxMessage.findFirst({ where: { id: messageId, workspaceId }, include: { department: { select: { id: true, name: true } } } });
        });
    }
    async create(userId, workspaceId, dto) {
        const membership = await this.prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId, workspaceId } } });
        if (!membership || membership.status !== 'ACTIVE')
            throw new common_1.NotFoundException('Workspace not found');
        if (dto.departmentId) {
            const department = await this.prisma.department.findFirst({ where: { id: dto.departmentId, workspaceId, isActive: true } });
            if (!department)
                throw new common_1.NotFoundException('Active department not found in this workspace');
        }
        const normalized = this.ingestion.normalize(dto);
        try {
            return await this.prisma.$transaction(async (tx) => {
                const message = await tx.inboxMessage.create({ data: { workspaceId, departmentId: dto.departmentId ?? null, source: normalized.source, type: normalized.type, status: client_1.MessageStatus.RECEIVED, sender: normalized.sender, subject: normalized.subject, content: normalized.content, mediaUrl: dto.mediaUrl, externalId: normalized.externalId, receivedAt: normalized.receivedAt, rawPayload: normalized.metadata }, include: { department: { select: { id: true, name: true } } } });
                await this.activities.record(tx, { workspaceId, messageId: message.id, performedById: userId, action: client_1.MessageActivityAction.CREATED, description: 'Message created', metadata: { source: normalized.source, type: normalized.type, externalId: normalized.externalId } });
                await this.processingJobs.enqueue(tx, workspaceId, message.id);
                return { message: 'Inbox message created successfully', data: message };
            });
        }
        catch (error) {
            if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002' && normalized.externalId)
                throw new common_1.ConflictException('A message with this external ID already exists for this source and workspace');
            throw error;
        }
    }
};
exports.MessagesService = MessagesService;
exports.MessagesService = MessagesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, message_activity_service_1.MessageActivityService, message_ingestion_service_1.MessageIngestionService, processing_jobs_service_1.ProcessingJobsService])
], MessagesService);
//# sourceMappingURL=messages.service.js.map