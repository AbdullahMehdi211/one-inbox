import { BadGatewayException, ConflictException, Injectable, InternalServerErrorException, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MessageProcessingStatus, MessageStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CLASSIFICATION_PROVIDER } from './classification.types';
import type { ClassificationProvider, ClassificationResult } from './classification.types';
import { Inject } from '@nestjs/common';
import { MessageActivityAction } from '@prisma/client';
import { MessageActivityService } from '../activity/message-activity.service';
import { allowedDepartments } from './classification-departments';

@Injectable()
export class ClassificationService {
  private readonly logger = new Logger(ClassificationService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    @Inject(CLASSIFICATION_PROVIDER) private readonly provider: ClassificationProvider,
    private readonly activities: MessageActivityService,
  ) {}

  async classify(userId: string | null, workspaceId: string, messageId: string, lease?: { jobId: string; leaseToken: string; leaseMs: number }) {
    const thresholdValue = this.config.get<string>('CLASSIFICATION_CONFIDENCE_THRESHOLD');
    const threshold = thresholdValue === undefined || thresholdValue.trim() === '' ? 0.75 : Number(thresholdValue);
    if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
      throw new InternalServerErrorException('Classification is temporarily unavailable');
    }
    if (userId) {
      const membership = await this.prisma.workspaceMember.findUnique({ where: { userId_workspaceId: { userId, workspaceId } } });
      if (!membership || membership.status !== 'ACTIVE') throw new NotFoundException('Workspace not found');
    }
    const message = await this.prisma.inboxMessage.findFirst({ where: { id: messageId, workspaceId } });
    if (!message) throw new NotFoundException('Message not found');
    if (lease) {
      const ownership = await this.prisma.messageProcessingJob.findFirst({ where: { id: lease.jobId, workspaceId, messageId, status: MessageProcessingStatus.PROCESSING, leaseToken: lease.leaseToken, leaseExpiresAt: { gt: new Date() } }, select: { id: true } });
      if (!ownership) throw new ConflictException('Processing lease was lost');
    }
    const departments = await this.prisma.department.findMany({ where: { workspaceId, isActive: true }, select: { id: true, name: true } });
    const availableNames = allowedDepartments.filter((name) => departments.some((department) => department.name.trim().toLowerCase() === name.toLowerCase()));
    if (!availableNames.length) throw new BadGatewayException('No supported active departments available');
    let output: unknown;
    try {
      output = await this.provider.classify({ content: message.content ?? '', subject: message.subject, sender: message.sender }, availableNames);
    } catch (error) {
      if (error instanceof BadGatewayException || error instanceof ServiceUnavailableException) throw error;
      this.logger.warn('Classification provider failed');
      throw new ServiceUnavailableException('Classification provider is unavailable');
    }
    if (!this.isValidResult(output)) throw new BadGatewayException('Classification provider returned an invalid result');
    const normalizedModelName = output.departmentName.trim().toLowerCase();
    const department = departments.find((item) => {
      const normalizedDepartmentName = item.name.trim().toLowerCase();
      return normalizedDepartmentName === normalizedModelName &&
        availableNames.some((name) => name.toLowerCase() === normalizedDepartmentName);
    });
    if (!department) throw new BadGatewayException('Classification provider returned an unavailable department');
    const status = output.needsReview || output.confidence < threshold ? MessageStatus.NEEDS_REVIEW : MessageStatus.CLASSIFIED;
    const existingPayload = message.rawPayload;
    const preservedPayload = existingPayload && typeof existingPayload === 'object' && !Array.isArray(existingPayload)
      ? existingPayload as Record<string, unknown>
      : existingPayload === null ? {} : { originalPayload: existingPayload };
    try {
      return await this.prisma.$transaction(async (tx) => {
      if (lease) {
        const ownership = await tx.messageProcessingJob.updateMany({
          where: { id: lease.jobId, workspaceId, messageId, status: MessageProcessingStatus.PROCESSING, leaseToken: lease.leaseToken, leaseExpiresAt: { gt: new Date() } },
          data: { leaseExpiresAt: new Date(Date.now() + lease.leaseMs) },
        });
        if (ownership.count !== 1) throw new ConflictException('Processing lease was lost');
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
      await this.activities.record(tx, { workspaceId, messageId: message.id, performedById: userId, action: MessageActivityAction.CLASSIFIED, description: 'Message classified', metadata: { departmentId: department.id, departmentName: department.name, confidence: output.confidence, status, requiresReview: status === MessageStatus.NEEDS_REVIEW } });
      return updated;
      });
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      this.logger.error('Failed to persist message classification');
      throw new ServiceUnavailableException('Classification could not be saved');
    }
  }

  private isValidResult(value: unknown): value is ClassificationResult {
    if (!value || typeof value !== 'object') return false;
    const result = value as Record<string, unknown>;
    return typeof result.departmentName === 'string' && result.departmentName.trim().length > 0 &&
      typeof result.confidence === 'number' && Number.isFinite(result.confidence) && result.confidence >= 0 && result.confidence <= 1 &&
      typeof result.needsReview === 'boolean' &&
      typeof result.reason === 'string' && result.reason.trim().length > 0 &&
      !!result.entities && typeof result.entities === 'object' && !Array.isArray(result.entities) &&
      Object.values(result.entities as Record<string, unknown>).every((item) => typeof item === 'string');
  }
}
