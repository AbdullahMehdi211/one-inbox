import { Module } from '@nestjs/common';

import { MessagesController } from './messages.controller';
import { MessagesService } from './messages.service';
import { ClassificationService } from './classification/classification.service';
import { CLASSIFICATION_PROVIDER } from './classification/classification.types';
import { OllamaClassificationProvider } from './classification/ollama-classification.provider';
import { MessageActivityService } from './activity/message-activity.service';
import { AttachmentsService } from './attachments/attachments.service';
import { LocalStorageProvider } from './storage/local-storage.provider';
import { STORAGE_PROVIDER } from './storage/storage.types';
import { MessageIngestionService } from './ingestion/message-ingestion.service';
import { IngestionRouterService } from './ingestion/ingestion-router.service';
import { ApiIngestionAdapter } from './ingestion/adapters/api-ingestion.adapter';
import { WhatsappIngestionAdapter } from './ingestion/adapters/whatsapp-ingestion.adapter';
import { EmailIngestionAdapter } from './ingestion/adapters/email-ingestion.adapter';
import { SmsIngestionAdapter } from './ingestion/adapters/sms-ingestion.adapter';
import { WebUploadIngestionAdapter } from './ingestion/adapters/web-upload-ingestion.adapter';
import { ProcessingController } from './processing/processing.controller';
import { ProcessingSettings } from './processing/processing-settings.service';
import { ProcessingJobsService } from './processing/processing-jobs.service';
import { MessageProcessingWorker } from './processing/message-processing.worker';

@Module({
  controllers: [MessagesController, ProcessingController],
  providers: [MessagesService, MessageIngestionService, IngestionRouterService, ApiIngestionAdapter, WhatsappIngestionAdapter, EmailIngestionAdapter, SmsIngestionAdapter, WebUploadIngestionAdapter, ClassificationService, MessageActivityService, AttachmentsService, LocalStorageProvider, ProcessingSettings, ProcessingJobsService, MessageProcessingWorker, { provide: STORAGE_PROVIDER, useExisting: LocalStorageProvider }, OllamaClassificationProvider, { provide: CLASSIFICATION_PROVIDER, useExisting: OllamaClassificationProvider }],
})
export class MessagesModule {}
