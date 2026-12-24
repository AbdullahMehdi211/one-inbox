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
Object.defineProperty(exports, "__esModule", { value: true });
exports.MessagesController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const jwt_auth_guard_1 = require("../auth/jwt-auth/jwt-auth.guard");
const create_message_dto_1 = require("./dto/create-message.dto");
const messages_service_1 = require("./messages.service");
const list_messages_query_dto_1 = require("./dto/list-messages-query.dto");
const classification_service_1 = require("./classification/classification.service");
const review_message_dto_1 = require("./dto/review-message.dto");
const assign_message_dto_1 = require("./dto/assign-message.dto");
const list_message_activities_query_dto_1 = require("./dto/list-message-activities-query.dto");
const attachments_service_1 = require("./attachments/attachments.service");
const ingestion_router_service_1 = require("./ingestion/ingestion-router.service");
const create_message_dto_2 = require("./dto/create-message.dto");
const maxAttachmentBytes = Number(process.env.MAX_ATTACHMENT_SIZE_BYTES ?? 10 * 1024 * 1024);
let MessagesController = class MessagesController {
    messagesService;
    classificationService;
    attachments;
    ingestion;
    constructor(messagesService, classificationService, attachments, ingestion) {
        this.messagesService = messagesService;
        this.classificationService = classificationService;
        this.attachments = attachments;
        this.ingestion = ingestion;
    }
    ingestMessage(req, workspaceId, source, contentType, payload) {
        if (!contentType || !/^application\/(?:[a-z0-9.+-]+\+)?json(?:\s*;|$)/i.test(contentType))
            throw new common_1.UnsupportedMediaTypeException('Ingestion requires a JSON payload');
        return this.ingestion.ingest(req.user.id, workspaceId, source, payload);
    }
    uploadAttachment(req, workspaceId, messageId, file) {
        return this.attachments.upload(req.user.id, workspaceId, messageId, file);
    }
    listAttachments(req, workspaceId, messageId) {
        return this.attachments.list(req.user.id, workspaceId, messageId);
    }
    async downloadAttachment(req, workspaceId, messageId, attachmentId, response) {
        const file = await this.attachments.download(req.user.id, workspaceId, messageId, attachmentId);
        response.setHeader('Content-Type', file.mimeType);
        response.setHeader('X-Content-Type-Options', 'nosniff');
        response.setHeader('Content-Disposition', `attachment; filename="${file.originalFilename.replace(/["\\\r\n]/g, '_')}"`);
        return new common_1.StreamableFile(file.data);
    }
    deleteAttachment(req, workspaceId, messageId, attachmentId) {
        return this.attachments.delete(req.user.id, workspaceId, messageId, attachmentId);
    }
    classify(req, workspaceId, messageId) {
        return this.classificationService.classify(req.user.id, workspaceId, messageId);
    }
    review(req, workspaceId, messageId, dto) {
        return this.messagesService.review(req.user.id, workspaceId, messageId, dto);
    }
    assign(req, workspaceId, messageId, dto) {
        return this.messagesService.assign(req.user.id, workspaceId, messageId, dto);
    }
    findAssigned(req, workspaceId, query) {
        return this.messagesService.findAssigned(req.user.id, workspaceId, query);
    }
    findAll(req, workspaceId, query) {
        return this.messagesService.findAll(req.user.id, workspaceId, query);
    }
    findOne(req, workspaceId, messageId) {
        return this.messagesService.findOne(req.user.id, workspaceId, messageId);
    }
    activities(req, workspaceId, messageId, query) {
        return this.messagesService.findActivities(req.user.id, workspaceId, messageId, query);
    }
    create(req, workspaceId, dto) {
        return this.messagesService.create(req.user.id, workspaceId, dto);
    }
};
exports.MessagesController = MessagesController;
__decorate([
    (0, common_1.Post)('ingest/:source'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('workspaceId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Param)('source', new common_1.ParseEnumPipe(create_message_dto_2.MessageSource))),
    __param(3, (0, common_1.Headers)('content-type')),
    __param(4, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, Object, Object]),
    __metadata("design:returntype", void 0)
], MessagesController.prototype, "ingestMessage", null);
__decorate([
    (0, common_1.Post)(':messageId/attachments'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', { limits: { fileSize: Number.isFinite(maxAttachmentBytes) && maxAttachmentBytes > 0 ? maxAttachmentBytes : 10 * 1024 * 1024 } })),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('workspaceId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Param)('messageId', common_1.ParseUUIDPipe)),
    __param(3, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, Object]),
    __metadata("design:returntype", void 0)
], MessagesController.prototype, "uploadAttachment", null);
__decorate([
    (0, common_1.Get)(':messageId/attachments'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('workspaceId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Param)('messageId', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], MessagesController.prototype, "listAttachments", null);
__decorate([
    (0, common_1.Get)(':messageId/attachments/:attachmentId/download'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('workspaceId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Param)('messageId', common_1.ParseUUIDPipe)),
    __param(3, (0, common_1.Param)('attachmentId', common_1.ParseUUIDPipe)),
    __param(4, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, String, Object]),
    __metadata("design:returntype", Promise)
], MessagesController.prototype, "downloadAttachment", null);
__decorate([
    (0, common_1.Delete)(':messageId/attachments/:attachmentId'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('workspaceId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Param)('messageId', common_1.ParseUUIDPipe)),
    __param(3, (0, common_1.Param)('attachmentId', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, String]),
    __metadata("design:returntype", void 0)
], MessagesController.prototype, "deleteAttachment", null);
__decorate([
    (0, common_1.Post)(':messageId/classify'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('workspaceId')),
    __param(2, (0, common_1.Param)('messageId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], MessagesController.prototype, "classify", null);
__decorate([
    (0, common_1.Patch)(':messageId/review'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('workspaceId')),
    __param(2, (0, common_1.Param)('messageId')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, review_message_dto_1.ReviewMessageDto]),
    __metadata("design:returntype", void 0)
], MessagesController.prototype, "review", null);
__decorate([
    (0, common_1.Patch)(':messageId/assignment'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('workspaceId')),
    __param(2, (0, common_1.Param)('messageId')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, assign_message_dto_1.AssignMessageDto]),
    __metadata("design:returntype", void 0)
], MessagesController.prototype, "assign", null);
__decorate([
    (0, common_1.Get)('assigned'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('workspaceId')),
    __param(2, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, list_messages_query_dto_1.ListMessagesQueryDto]),
    __metadata("design:returntype", void 0)
], MessagesController.prototype, "findAssigned", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('workspaceId')),
    __param(2, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, list_messages_query_dto_1.ListMessagesQueryDto]),
    __metadata("design:returntype", void 0)
], MessagesController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':messageId'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('workspaceId')),
    __param(2, (0, common_1.Param)('messageId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], MessagesController.prototype, "findOne", null);
__decorate([
    (0, common_1.Get)(':messageId/activities'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('workspaceId')),
    __param(2, (0, common_1.Param)('messageId')),
    __param(3, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, list_message_activities_query_dto_1.ListMessageActivitiesQueryDto]),
    __metadata("design:returntype", void 0)
], MessagesController.prototype, "activities", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('workspaceId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, create_message_dto_1.CreateMessageDto]),
    __metadata("design:returntype", void 0)
], MessagesController.prototype, "create", null);
exports.MessagesController = MessagesController = __decorate([
    (0, common_1.Controller)('workspaces/:workspaceId/messages'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [messages_service_1.MessagesService, classification_service_1.ClassificationService, attachments_service_1.AttachmentsService, ingestion_router_service_1.IngestionRouterService])
], MessagesController);
//# sourceMappingURL=messages.controller.js.map