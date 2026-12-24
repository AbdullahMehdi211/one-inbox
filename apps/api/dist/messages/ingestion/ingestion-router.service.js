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
var IngestionRouterService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.IngestionRouterService = void 0;
const common_1 = require("@nestjs/common");
const node_crypto_1 = require("node:crypto");
const messages_service_1 = require("../messages.service");
const api_ingestion_adapter_1 = require("./adapters/api-ingestion.adapter");
const email_ingestion_adapter_1 = require("./adapters/email-ingestion.adapter");
const sms_ingestion_adapter_1 = require("./adapters/sms-ingestion.adapter");
const web_upload_ingestion_adapter_1 = require("./adapters/web-upload-ingestion.adapter");
const whatsapp_ingestion_adapter_1 = require("./adapters/whatsapp-ingestion.adapter");
let IngestionRouterService = IngestionRouterService_1 = class IngestionRouterService {
    messages;
    logger = new common_1.Logger(IngestionRouterService_1.name);
    adapters;
    constructor(messages, api, whatsapp, email, sms, webUpload) {
        this.messages = messages;
        this.adapters = new Map([[api.source, api], [whatsapp.source, whatsapp], [email.source, email], [sms.source, sms], [webUpload.source, webUpload]]);
    }
    async ingest(userId, workspaceId, source, payload) {
        const correlationId = (0, node_crypto_1.randomUUID)();
        const startedAt = Date.now();
        const adapter = this.adapters.get(source);
        if (!adapter)
            throw new common_1.BadRequestException('Unsupported ingestion source');
        try {
            const result = await this.messages.create(userId, workspaceId, await adapter.adapt(payload));
            const messageId = result && typeof result === 'object' && 'data' in result && result.data && typeof result.data === 'object' && 'id' in result.data ? result.data.id : undefined;
            this.logger.log(JSON.stringify({ event: 'message_ingestion', correlationId, workspaceId, source, outcome: 'success', ...(typeof messageId === 'string' ? { messageId } : {}), durationMs: Date.now() - startedAt }));
            return result;
        }
        catch (error) {
            const status = error instanceof common_1.HttpException ? error.getStatus() : 500;
            const category = status === 400 ? 'validation' : status === 401 ? 'authentication' : status === 403 ? 'authorization' : status === 404 ? 'not_found' : status === 409 ? 'duplicate' : status >= 500 ? 'internal' : 'request';
            this.logger.warn(JSON.stringify({ event: 'message_ingestion', correlationId, workspaceId, source, outcome: 'failure', errorCategory: category, durationMs: Date.now() - startedAt }));
            if (error instanceof common_1.HttpException)
                throw error;
            throw new common_1.InternalServerErrorException('Message ingestion failed');
        }
    }
};
exports.IngestionRouterService = IngestionRouterService;
exports.IngestionRouterService = IngestionRouterService = IngestionRouterService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [messages_service_1.MessagesService, api_ingestion_adapter_1.ApiIngestionAdapter, whatsapp_ingestion_adapter_1.WhatsappIngestionAdapter, email_ingestion_adapter_1.EmailIngestionAdapter, sms_ingestion_adapter_1.SmsIngestionAdapter, web_upload_ingestion_adapter_1.WebUploadIngestionAdapter])
], IngestionRouterService);
//# sourceMappingURL=ingestion-router.service.js.map