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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var ClassificationService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ClassificationService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const classification_types_1 = require("./classification.types");
const common_2 = require("@nestjs/common");
const client_2 = require("@prisma/client");
const message_activity_service_1 = require("../activity/message-activity.service");
const classification_departments_1 = require("./classification-departments");
let ClassificationService = ClassificationService_1 = class ClassificationService {
    prisma;
    config;
    provider;
    activities;
    logger = new common_1.Logger(ClassificationService_1.name);
    constructor(prisma, config, provider, activities) {
        this.prisma = prisma;
        this.config = config;
        this.provider = provider;
        this.activities = activities;
    }
    async classify(userId, workspaceId, messageId, lease) {
        const thresholdValue = this.config.get('CLASSIFICATION_CONFIDENCE_THRESHOLD');
        const threshold = thresholdValue === undefined || thresholdValue.trim() === '' ? 0.75 : Number(thresholdValue);
        if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
            throw new common_1.InternalServerErrorException('Classification is temporarily unavailable');
        }
        if (userId) {
            const membership = await this.prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId, workspaceId } } });
            if (!membership || membership.status !== 'ACTIVE')
                throw new common_1.NotFoundException('Workspace not found');
        }
        const message = await this.prisma.inboxMessage.findFirst({ where: { id: messageId, workspaceId } });
        if (!message)
            throw new common_1.NotFoundException('Message not found');
        if (lease) {
            const ownership = await this.prisma.messageProcessingJob.findFirst({ where: { id: lease.jobId, workspaceId, messageId, status: client_1.MessageProcessingStatus.PROCESSING, leaseToken: lease.leaseToken, leaseExpiresAt: { gt: new Date() } }, select: { id: true } });
            if (!ownership)
                throw new common_1.ConflictException('Processing lease was lost');
        }
        const departments = await this.prisma.department.findMany({ where: { workspaceId, isActive: true }, select: { id: true, name: true } });
        const availableNames = classification_departments_1.allowedDepartments.filter((name) => departments.some((department) => department.name.trim().toLowerCase() === name.toLowerCase()));
        if (!availableNames.length)
            throw new common_1.BadGatewayException('No supported active departments available');
        let output;
        try {
            output = await this.provider.classify({ content: message.content ?? '', subject: message.subject, sender: message.sender }, availableNames);
        }
        catch (error) {
            if (error instanceof common_1.BadGatewayException || error instanceof common_1.ServiceUnavailableException)
                throw error;
            this.logger.warn('Classification provider failed');
            throw new common_1.ServiceUnavailableException('Classification provider is unavailable');
        }
        if (!this.isValidResult(output))
            throw new common_1.BadGatewayException('Classification provider returned an invalid result');
        const normalizedModelName = output.departmentName.trim().toLowerCase();
        const department = departments.find((item) => {
            const normalizedDepartmentName = item.name.trim().toLowerCase();
            return normalizedDepartmentName === normalizedModelName &&
                availableNames.some((name) => name.toLowerCase() === normalizedDepartmentName);
        });
        if (!department)
            throw new common_1.BadGatewayException('Classification provider returned an unavailable department');
        const status = output.needsReview || output.confidence < threshold ? client_1.MessageStatus.NEEDS_REVIEW : client_1.MessageStatus.CLASSIFIED;
        const existingPayload = message.rawPayload;
        const preservedPayload = existingPayload && typeof existingPayload === 'object' && !Array.isArray(existingPayload)
            ? existingPayload
            : existingPayload === null ? {} : { originalPayload: existingPayload };
        try {
            return await this.prisma.$transaction(async (tx) => {
                if (lease) {
                    const ownership = await tx.messageProcessingJob.updateMany({
                        where: { id: lease.jobId, workspaceId, messageId, status: client_1.MessageProcessingStatus.PROCESSING, leaseToken: lease.leaseToken, leaseExpiresAt: { gt: new Date() } },
                        data: { leaseExpiresAt: new Date(Date.now() + lease.leaseMs) },
                    });
                    if (ownership.count !== 1)
                        throw new common_1.ConflictException('Processing lease was lost');
                }
                const updated = await tx.inboxMessage.update({
                    where: { id: message.id },
                    data: {
                        departmentId: department.id,
                        classificationConfidence: output.confidence,
                        classificationReason: output.reason,
                        rawPayload: { ...preservedPayload, classification: { entities: output.entities } },
                        status,
                    },
                    include: { department: { select: { id: true, name: true } } },
                });
                await this.activities.record(tx, { workspaceId, messageId: message.id, performedById: userId, action: client_2.MessageActivityAction.CLASSIFIED, description: 'Message classified', metadata: { departmentId: department.id, departmentName: department.name, confidence: output.confidence, status, requiresReview: status === client_1.MessageStatus.NEEDS_REVIEW } });
                return updated;
            });
        }
        catch (error) {
            if (error instanceof common_1.ConflictException)
                throw error;
            this.logger.error('Failed to persist message classification');
            throw new common_1.ServiceUnavailableException('Classification could not be saved');
        }
    }
    isValidResult(value) {
        if (!value || typeof value !== 'object')
            return false;
        const result = value;
        return typeof result.departmentName === 'string' && result.departmentName.trim().length > 0 &&
            typeof result.confidence === 'number' && Number.isFinite(result.confidence) && result.confidence >= 0 && result.confidence <= 1 &&
            typeof result.needsReview === 'boolean' &&
            typeof result.reason === 'string' && result.reason.trim().length > 0 &&
            !!result.entities && typeof result.entities === 'object' && !Array.isArray(result.entities) &&
            Object.values(result.entities).every((item) => typeof item === 'string');
    }
};
exports.ClassificationService = ClassificationService;
exports.ClassificationService = ClassificationService = ClassificationService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, common_2.Inject)(classification_types_1.CLASSIFICATION_PROVIDER)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService, Object, message_activity_service_1.MessageActivityService])
], ClassificationService);
//# sourceMappingURL=classification.service.js.map