"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MessagesModule = void 0;
const common_1 = require("@nestjs/common");
const messages_controller_1 = require("./messages.controller");
const messages_service_1 = require("./messages.service");
const classification_service_1 = require("./classification/classification.service");
const classification_types_1 = require("./classification/classification.types");
const ollama_classification_provider_1 = require("./classification/ollama-classification.provider");
const message_activity_service_1 = require("./activity/message-activity.service");
const attachments_service_1 = require("./attachments/attachments.service");
const local_storage_provider_1 = require("./storage/local-storage.provider");
const storage_types_1 = require("./storage/storage.types");
const message_ingestion_service_1 = require("./ingestion/message-ingestion.service");
const ingestion_router_service_1 = require("./ingestion/ingestion-router.service");
const api_ingestion_adapter_1 = require("./ingestion/adapters/api-ingestion.adapter");
const whatsapp_ingestion_adapter_1 = require("./ingestion/adapters/whatsapp-ingestion.adapter");
const email_ingestion_adapter_1 = require("./ingestion/adapters/email-ingestion.adapter");
const sms_ingestion_adapter_1 = require("./ingestion/adapters/sms-ingestion.adapter");
const web_upload_ingestion_adapter_1 = require("./ingestion/adapters/web-upload-ingestion.adapter");
const processing_controller_1 = require("./processing/processing.controller");
const processing_settings_service_1 = require("./processing/processing-settings.service");
const processing_jobs_service_1 = require("./processing/processing-jobs.service");
const message_processing_worker_1 = require("./processing/message-processing.worker");
let MessagesModule = class MessagesModule {
};
exports.MessagesModule = MessagesModule;
exports.MessagesModule = MessagesModule = __decorate([
    (0, common_1.Module)({
        controllers: [messages_controller_1.MessagesController, processing_controller_1.ProcessingController],
        providers: [messages_service_1.MessagesService, message_ingestion_service_1.MessageIngestionService, ingestion_router_service_1.IngestionRouterService, api_ingestion_adapter_1.ApiIngestionAdapter, whatsapp_ingestion_adapter_1.WhatsappIngestionAdapter, email_ingestion_adapter_1.EmailIngestionAdapter, sms_ingestion_adapter_1.SmsIngestionAdapter, web_upload_ingestion_adapter_1.WebUploadIngestionAdapter, classification_service_1.ClassificationService, message_activity_service_1.MessageActivityService, attachments_service_1.AttachmentsService, local_storage_provider_1.LocalStorageProvider, processing_settings_service_1.ProcessingSettings, processing_jobs_service_1.ProcessingJobsService, message_processing_worker_1.MessageProcessingWorker, { provide: storage_types_1.STORAGE_PROVIDER, useExisting: local_storage_provider_1.LocalStorageProvider }, ollama_classification_provider_1.OllamaClassificationProvider, { provide: classification_types_1.CLASSIFICATION_PROVIDER, useExisting: ollama_classification_provider_1.OllamaClassificationProvider }],
    })
], MessagesModule);
//# sourceMappingURL=messages.module.js.map