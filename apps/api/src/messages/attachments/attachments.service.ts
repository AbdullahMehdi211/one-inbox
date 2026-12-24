import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { MessageActivityAction } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { MessageActivityService } from '../activity/message-activity.service';
import { STORAGE_PROVIDER } from '../storage/storage.types';
import type { StorageProvider } from '../storage/storage.types';
import { Inject } from '@nestjs/common';
import { basename } from 'node:path';

const allow = new Map([['.pdf', 'application/pdf'], ['.png', 'image/png'], ['.jpg', 'image/jpeg'], ['.jpeg', 'image/jpeg'], ['.txt', 'text/plain']]);
const publicFields = { id: true, messageId: true, originalFilename: true, mimeType: true, extension: true, sizeBytes: true, storageProvider: true, uploadedById: true, createdAt: true } as const;
export interface IncomingAttachment { originalname: string; mimetype: string; size: number; buffer: Buffer; }

@Injectable()
export class AttachmentsService {
  private readonly logger = new Logger(AttachmentsService.name);
  constructor(private readonly prisma: PrismaService, private readonly activity: MessageActivityService, @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider) {}
  private async assertMessage(userId: string, workspaceId: string, messageId: string) {
    const member = await this.prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId, workspaceId } } });
    if (!member || member.status !== 'ACTIVE') throw new NotFoundException('Workspace not found');
    const message = await this.prisma.inboxMessage.findFirst({ where: { id: messageId, workspaceId }, select: { id: true } });
    if (!message) throw new NotFoundException('Message not found');
  }
  private validate(file: IncomingAttachment) {
    const configuredLimit = Number(process.env.MAX_ATTACHMENT_SIZE_BYTES ?? 10 * 1024 * 1024);
    const maxBytes = Number.isFinite(configuredLimit) && configuredLimit > 0 ? configuredLimit : 10 * 1024 * 1024;
    if (!file || !Buffer.isBuffer(file.buffer) || !Number.isInteger(file.size) || file.size > maxBytes) throw new BadRequestException('Invalid attachment');
    const extension = file.originalname.slice(file.originalname.lastIndexOf('.')).toLowerCase();
    const expected = allow.get(extension);
    if (!file.size || !file.buffer?.length) throw new BadRequestException('File must not be empty');
    if (!expected || expected !== file.mimetype) throw new BadRequestException('Unsupported attachment type');
    const valid = extension === '.pdf' ? file.buffer.subarray(0, 5).toString() === '%PDF-' : extension === '.png' ? file.buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : extension === '.jpg' || extension === '.jpeg' ? file.buffer[0] === 0xff && file.buffer[1] === 0xd8 : !file.buffer.includes(0) && Buffer.from(file.buffer.toString('utf8')).equals(file.buffer);
    if (!valid) throw new BadRequestException('Attachment content does not match its file type');
    return { extension, mimeType: expected };
  }
  async upload(userId: string, workspaceId: string, messageId: string, file: IncomingAttachment) {
    await this.assertMessage(userId, workspaceId, messageId);
    if (!file) throw new BadRequestException('A file is required');
    const { extension, mimeType } = this.validate(file);
    const stored = await this.storage.store(file.buffer, extension);
    const originalFilename = basename(file.originalname.replace(/\\/g, '/')).replace(/[\x00-\x1f\x7f]/g, '_').slice(0, 255) || `attachment${extension}`;
    try {
      return await this.prisma.$transaction(async tx => {
        const attachment = await tx.messageAttachment.create({ data: { messageId, uploadedById: userId, originalFilename, storedFilename: stored.storedFilename, mimeType, extension, sizeBytes: file.size, storageProvider: 'local', storageKey: stored.storageKey }, select: publicFields });
        await this.activity.record(tx, { workspaceId, messageId, performedById: userId, action: MessageActivityAction.ATTACHMENT_UPLOADED, description: 'Attachment uploaded', metadata: { attachmentId: attachment.id, originalFilename: attachment.originalFilename, mimeType, sizeBytes: file.size } });
        return attachment;
      });
    } catch {
      try { await this.storage.delete(stored.storageKey); } catch { this.logger.error('Failed to clean up attachment after database failure'); }
      throw new ServiceUnavailableException('Attachment could not be saved');
    }
  }
  async list(userId: string, workspaceId: string, messageId: string) {
    await this.assertMessage(userId, workspaceId, messageId);
    return this.prisma.messageAttachment.findMany({ where: { messageId }, select: publicFields, orderBy: { createdAt: 'desc' } });
  }
  async download(userId: string, workspaceId: string, messageId: string, attachmentId: string) {
    await this.assertMessage(userId, workspaceId, messageId);
    const row = await this.prisma.messageAttachment.findFirst({ where: { id: attachmentId, messageId }, select: { storageKey: true, mimeType: true, originalFilename: true } });
    if (!row) throw new NotFoundException('Attachment not found');
    return { ...row, data: await this.storage.retrieve(row.storageKey) };
  }
  async delete(userId: string, workspaceId: string, messageId: string, attachmentId: string) {
    await this.assertMessage(userId, workspaceId, messageId);
    const membership = await this.prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId, workspaceId } }, select: { role: true } });
    const row = await this.prisma.messageAttachment.findFirst({ where: { id: attachmentId, messageId } });
    if (!row) throw new NotFoundException('Attachment not found');
    if (membership?.role !== 'OWNER' && membership?.role !== 'ADMIN' && row.uploadedById !== userId) throw new ForbiddenException('You do not have permission to delete this attachment');
    try {
      await this.prisma.$transaction(async tx => {
        await tx.messageAttachment.delete({ where: { id: attachmentId } });
        await this.activity.record(tx, { workspaceId, messageId, performedById: userId, action: MessageActivityAction.ATTACHMENT_DELETED, description: 'Attachment deleted', metadata: { attachmentId, originalFilename: row.originalFilename, mimeType: row.mimeType, sizeBytes: row.sizeBytes } });
      });
    } catch {
      this.logger.error('Attachment database deletion failed');
      throw new ServiceUnavailableException('Attachment could not be deleted');
    }
    // Once the transaction commits, a cleanup failure can only leave an orphan
    // file. The reconciliation tool can identify it for later removal.
    try {
      await this.storage.delete(row.storageKey);
    } catch {
      this.logger.error(`Attachment file cleanup failed for attachment ${attachmentId}`);
    }
    return { message: 'Attachment deleted successfully' };
  }
}
