"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WebUploadIngestionAdapter = void 0;
const common_1 = require("@nestjs/common");
const create_message_dto_1 = require("../../dto/create-message.dto");
const adapter_validation_1 = require("./adapter-validation");
let WebUploadIngestionAdapter = class WebUploadIngestionAdapter {
    source = create_message_dto_1.MessageSource.WEB_UPLOAD;
    async adapt(payload) {
        const input = (0, adapter_validation_1.objectPayload)(payload);
        (0, adapter_validation_1.allowOnlyKeys)(input, ['type', 'sender', 'subject', 'content', 'mediaUrl', 'id', 'receivedAt', 'metadata']);
        if (typeof input.mediaUrl !== 'string' || input.mediaUrl.trim().length === 0)
            throw new common_1.BadRequestException('Invalid ingestion payload');
        return (0, adapter_validation_1.validateMessage)({ type: input.type ?? 'DOCUMENT', sender: input.sender, subject: input.subject, content: input.content, mediaUrl: input.mediaUrl, externalId: input.id, receivedAt: (0, adapter_validation_1.timestamp)(input.receivedAt), metadata: input.metadata }, this.source);
    }
};
exports.WebUploadIngestionAdapter = WebUploadIngestionAdapter;
exports.WebUploadIngestionAdapter = WebUploadIngestionAdapter = __decorate([
    (0, common_1.Injectable)()
], WebUploadIngestionAdapter);
//# sourceMappingURL=web-upload-ingestion.adapter.js.map