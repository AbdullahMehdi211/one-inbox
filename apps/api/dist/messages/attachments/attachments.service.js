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
var AttachmentsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AttachmentsService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const message_activity_service_1 = require("../activity/message-activity.service");
const storage_types_1 = require("../storage/storage.types");
const common_2 = require("@nestjs/common");
const node_path_1 = require("node:path");
const allow = new Map([['.pdf', 'application/pdf'], ['.png', 'image/png'], ['.jpg', 'image/jpeg'], ['.jpeg', 'image/jpeg'], ['.txt', 'text/plain']]);
const publicFields = { id: true, messageId: true, originalFilename: true, mimeType: true, extension: true, sizeBytes: true, storageProvider: true, uploadedById: true, createdAt: true };
let AttachmentsService = AttachmentsService_1 = class AttachmentsService {
    prisma;
    activity;
    storage;
    logger = new common_1.Logger(AttachmentsService_1.name);
    constructor(prisma, activity, storage) {
        this.prisma = prisma;
        this.activity = activity;
        this.storage = storage;
    }
    async assertMessage(userId, workspaceId, messageId) {
        const member = await this.prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId, workspaceId } } });
        if (!member || member.status !== 'ACTIVE')
            throw new common_1.NotFoundException('Workspace not found');
        const message = await this.prisma.inboxMessage.findFirst({ where: { id: messageId, workspaceId }, select: { id: true } });
        if (!message)
            throw new common_1.NotFoundException('Message not found');
    }
    validate(file) {
        const configuredLimit = Number(process.env.MAX_ATTACHMENT_SIZE_BYTES ?? 10 * 1024 * 1024);
        const maxBytes = Number.isFinite(configuredLimit) && configuredLimit > 0 ? configuredLimit : 10 * 1024 * 1024;
        if (!file || !Buffer.isBuffer(file.buffer) || !Number.isInteger(file.size) || file.size > maxBytes)
            throw new common_1.BadRequestException('Invalid attachment');
        const extension = file.originalname.slice(file.originalname.lastIndexOf('.')).toLowerCase();
        const expected = allow.get(extension);
        if (!file.size || !file.buffer?.length)
            throw new common_1.BadRequestException('File must not be empty');
        if (!expected || expected !== file.mimetype)
            throw new common_1.BadRequestException('Unsupported attachment type');
        const valid = extension === '.pdf' ? file.buffer.subarray(0, 5).toString() === '%PDF-' : extension === '.png' ? file.buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) : extension === '.jpg' || extension === '.jpeg' ? file.buffer[0] === 0xff && file.buffer[1] === 0xd8 : !file.buffer.includes(0) && Buffer.from(file.buffer.toString('utf8')).equals(file.buffer);
        if (!valid)
            throw new common_1.BadRequestException('Attachment content does not match its file type');
        return { extension, mimeType: expected };
    }
    async upload(userId, workspaceId, messageId, file) {
        await this.assertMessage(userId, workspaceId, messageId);
        if (!file)
            throw new common_1.BadRequestException('A file is required');
        const { extension, mimeType } = this.validate(file);
        const stored = await this.storage.store(file.buffer, extension);
        const originalFilename = (0, node_path_1.basename)(file.originalname.replace(/\\/g, '/')).replace(/[\x00-\x1f\x7f]/g, '_').slice(0, 255) || `attachment${extension}`;
        try {
            return await this.prisma.$transaction(async (tx) => {
                const attachment = await tx.messageAttachment.create({ data: { messageId, uploadedById: userId, originalFilename, storedFilename: stored.storedFilename, mimeType, extension, sizeBytes: file.size, storageProvider: 'local', storageKey: stored.storageKey }, select: publicFields });
                await this.activity.record(tx, { workspaceId, messageId, performedById: userId, action: client_1.MessageActivityAction.ATTACHMENT_UPLOADED, description: 'Attachment uploaded', metadata: { attachmentId: attachment.id, originalFilename: attachment.originalFilename, mimeType, sizeBytes: file.size } });
                return attachment;
            });
        }
        catch {
            try {
                await this.storage.delete(stored.storageKey);
            }
            catch {
                this.logger.error('Failed to clean up attachment after database failure');
            }
            throw new common_1.ServiceUnavailableException('Attachment could not be saved');
        }
    }
    async list(userId, workspaceId, messageId) {
        await this.assertMessage(userId, workspaceId, messageId);
        return this.prisma.messageAttachment.findMany({ where: { messageId }, select: publicFields, orderBy: { createdAt: 'desc' } });
    }
    async download(userId, workspaceId, messageId, attachmentId) {
        await this.assertMessage(userId, workspaceId, messageId);
        const row = await this.prisma.messageAttachment.findFirst({ where: { id: attachmentId, messageId }, select: { storageKey: true, mimeType: true, originalFilename: true } });
        if (!row)
            throw new common_1.NotFoundException('Attachment not found');
        return { ...row, data: await this.storage.retrieve(row.storageKey) };
    }
    async delete(userId, workspaceId, messageId, attachmentId) {
        await this.assertMessage(userId, workspaceId, messageId);
        const membership = await this.prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId, workspaceId } }, select: { role: true } });
        const row = await this.prisma.messageAttachment.findFirst({ where: { id: attachmentId, messageId } });
        if (!row)
            throw new common_1.NotFoundException('Attachment not found');
        if (membership?.role !== 'OWNER' && membership?.role !== 'ADMIN' && row.uploadedById !== userId)
            throw new common_1.ForbiddenException('You do not have permission to delete this attachment');
        try {
            await this.prisma.$transaction(async (tx) => {
                await tx.messageAttachment.delete({ where: { id: attachmentId } });
                await this.activity.record(tx, { workspaceId, messageId, performedById: userId, action: client_1.MessageActivityAction.ATTACHMENT_DELETED, description: 'Attachment deleted', metadata: { attachmentId, originalFilename: row.originalFilename, mimeType: row.mimeType, sizeBytes: row.sizeBytes } });
            });
        }
        catch {
            this.logger.error('Attachment database deletion failed');
            throw new common_1.ServiceUnavailableException('Attachment could not be deleted');
        }
        try {
            await this.storage.delete(row.storageKey);
        }
        catch {
            this.logger.error(`Attachment file cleanup failed for attachment ${attachmentId}`);
        }
        return { message: 'Attachment deleted successfully' };
    }
};
exports.AttachmentsService = AttachmentsService;
exports.AttachmentsService = AttachmentsService = AttachmentsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, common_2.Inject)(storage_types_1.STORAGE_PROVIDER)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, message_activity_service_1.MessageActivityService, Object])
], AttachmentsService);
//# sourceMappingURL=attachments.service.js.map