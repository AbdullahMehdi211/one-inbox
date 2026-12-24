import { Body, Controller, Delete, Get, Headers, Param, ParseEnumPipe, ParseUUIDPipe, Patch, Post, Query, Request, Res, StreamableFile, UnsupportedMediaTypeException, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { IncomingAttachment } from './attachments/attachments.service';

import { JwtAuthGuard } from '../auth/jwt-auth/jwt-auth.guard';
import { CreateMessageDto } from './dto/create-message.dto';
import { MessagesService } from './messages.service';
import { ListMessagesQueryDto } from './dto/list-messages-query.dto';
import { ClassificationService } from './classification/classification.service';
import { ReviewMessageDto } from './dto/review-message.dto';
import { AssignMessageDto } from './dto/assign-message.dto';
import { ListMessageActivitiesQueryDto } from './dto/list-message-activities-query.dto';
import { AttachmentsService } from './attachments/attachments.service';
import { IngestionRouterService } from './ingestion/ingestion-router.service';
import { MessageSource } from './dto/create-message.dto';

const maxAttachmentBytes = Number(process.env.MAX_ATTACHMENT_SIZE_BYTES ?? 10 * 1024 * 1024);

@Controller('workspaces/:workspaceId/messages')
@UseGuards(JwtAuthGuard)
export class MessagesController {
  constructor(private readonly messagesService: MessagesService, private readonly classificationService: ClassificationService, private readonly attachments: AttachmentsService, private readonly ingestion: IngestionRouterService) {}

  @Post('ingest/:source')
  ingestMessage(@Request() req: { user: { id: string } }, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('source', new ParseEnumPipe(MessageSource)) source: MessageSource, @Headers('content-type') contentType: string | undefined, @Body() payload: unknown) {
    if (!contentType || !/^application\/(?:[a-z0-9.+-]+\+)?json(?:\s*;|$)/i.test(contentType)) throw new UnsupportedMediaTypeException('Ingestion requires a JSON payload');
    return this.ingestion.ingest(req.user.id, workspaceId, source, payload);
  }

  @Post(':messageId/attachments')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: Number.isFinite(maxAttachmentBytes) && maxAttachmentBytes > 0 ? maxAttachmentBytes : 10 * 1024 * 1024 } }))
  uploadAttachment(@Request() req: { user: { id: string } }, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('messageId', ParseUUIDPipe) messageId: string, @UploadedFile() file: IncomingAttachment) {
    return this.attachments.upload(req.user.id, workspaceId, messageId, file);
  }

  @Get(':messageId/attachments')
  listAttachments(@Request() req: { user: { id: string } }, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('messageId', ParseUUIDPipe) messageId: string) {
    return this.attachments.list(req.user.id, workspaceId, messageId);
  }

  @Get(':messageId/attachments/:attachmentId/download')
  async downloadAttachment(@Request() req: { user: { id: string } }, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('messageId', ParseUUIDPipe) messageId: string, @Param('attachmentId', ParseUUIDPipe) attachmentId: string, @Res({ passthrough: true }) response: { setHeader(name: string, value: string): void }) {
    const file = await this.attachments.download(req.user.id, workspaceId, messageId, attachmentId);
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Content-Disposition', `attachment; filename="${file.originalFilename.replace(/["\\\r\n]/g, '_')}"`);
    return new StreamableFile(file.data);
  }

  @Delete(':messageId/attachments/:attachmentId')
  deleteAttachment(@Request() req: { user: { id: string } }, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('messageId', ParseUUIDPipe) messageId: string, @Param('attachmentId', ParseUUIDPipe) attachmentId: string) {
    return this.attachments.delete(req.user.id, workspaceId, messageId, attachmentId);
  }

  @Post(':messageId/classify')
  classify(@Request() req: { user: { id: string } }, @Param('workspaceId') workspaceId: string, @Param('messageId') messageId: string) {
    return this.classificationService.classify(req.user.id, workspaceId, messageId);
  }

  @Patch(':messageId/review')
  review(
    @Request() req: { user: { id: string } },
    @Param('workspaceId') workspaceId: string,
    @Param('messageId') messageId: string,
    @Body() dto: ReviewMessageDto,
  ) {
    return this.messagesService.review(req.user.id, workspaceId, messageId, dto);
  }

  @Patch(':messageId/assignment')
  assign(
    @Request() req: { user: { id: string } },
    @Param('workspaceId') workspaceId: string,
    @Param('messageId') messageId: string,
    @Body() dto: AssignMessageDto,
  ) {
    return this.messagesService.assign(req.user.id, workspaceId, messageId, dto);
  }

  @Get('assigned')
  findAssigned(
    @Request() req: { user: { id: string } },
    @Param('workspaceId') workspaceId: string,
    @Query() query: ListMessagesQueryDto,
  ) {
    return this.messagesService.findAssigned(req.user.id, workspaceId, query);
  }

  @Get()
  findAll(
    @Request() req: { user: { id: string } },
    @Param('workspaceId') workspaceId: string,
    @Query() query: ListMessagesQueryDto,
  ) {
    return this.messagesService.findAll(req.user.id, workspaceId, query);
  }

  @Get(':messageId')
  findOne(
    @Request() req: { user: { id: string } },
    @Param('workspaceId') workspaceId: string,
    @Param('messageId') messageId: string,
  ) {
    return this.messagesService.findOne(req.user.id, workspaceId, messageId);
  }

  @Get(':messageId/activities')
  activities(@Request() req: { user: { id: string } }, @Param('workspaceId') workspaceId: string, @Param('messageId') messageId: string, @Query() query: ListMessageActivitiesQueryDto) {
    return this.messagesService.findActivities(req.user.id, workspaceId, messageId, query);
  }

  @Post()
  create(
    @Request() req: { user: { id: string } },
    @Param('workspaceId') workspaceId: string,
    @Body() dto: CreateMessageDto,
  ) {
    return this.messagesService.create(req.user.id, workspaceId, dto);
  }
}
