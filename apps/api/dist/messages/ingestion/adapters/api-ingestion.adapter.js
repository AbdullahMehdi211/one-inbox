"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiIngestionAdapter = void 0;
const common_1 = require("@nestjs/common");
const create_message_dto_1 = require("../../dto/create-message.dto");
const adapter_validation_1 = require("./adapter-validation");
let ApiIngestionAdapter = class ApiIngestionAdapter {
    source = create_message_dto_1.MessageSource.API;
    async adapt(payload) {
        const input = (0, adapter_validation_1.objectPayload)(payload);
        (0, adapter_validation_1.allowOnlyKeys)(input, ['type', 'departmentId', 'sender', 'subject', 'content', 'recipient', 'originalLanguage', 'receivedAt', 'metadata', 'mediaUrl', 'externalId']);
        return (0, adapter_validation_1.validateMessage)(input, this.source);
    }
};
exports.ApiIngestionAdapter = ApiIngestionAdapter;
exports.ApiIngestionAdapter = ApiIngestionAdapter = __decorate([
    (0, common_1.Injectable)()
], ApiIngestionAdapter);
//# sourceMappingURL=api-ingestion.adapter.js.map