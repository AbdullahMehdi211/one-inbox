"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmailIngestionAdapter = void 0;
const common_1 = require("@nestjs/common");
const class_validator_1 = require("class-validator");
const create_message_dto_1 = require("../../dto/create-message.dto");
const adapter_validation_1 = require("./adapter-validation");
let EmailIngestionAdapter = class EmailIngestionAdapter {
    source = create_message_dto_1.MessageSource.EMAIL;
    async adapt(payload) {
        const input = (0, adapter_validation_1.objectPayload)(payload);
        (0, adapter_validation_1.allowOnlyKeys)(input, ['from', 'to', 'subject', 'body', 'id', 'receivedAt', 'metadata']);
        if (typeof input.from !== 'string' || typeof input.body !== 'string' || input.to === undefined)
            throw new common_1.BadRequestException('Invalid ingestion payload');
        if (Array.isArray(input.to) && (!input.to.length || input.to.some((item) => typeof item !== 'string')))
            throw new common_1.BadRequestException('Invalid ingestion payload');
        if (input.to !== undefined && !Array.isArray(input.to) && typeof input.to !== 'string')
            throw new common_1.BadRequestException('Invalid ingestion payload');
        const recipients = Array.isArray(input.to) ? input.to : typeof input.to === 'string' ? input.to.split(',') : [];
        if (!(0, class_validator_1.isEmail)(input.from) || recipients.length > 20 || recipients.some((recipient) => !(0, class_validator_1.isEmail)(recipient.trim())))
            throw new common_1.BadRequestException('Invalid ingestion payload');
        return (0, adapter_validation_1.validateMessage)({ sender: input.from, recipient: Array.isArray(input.to) ? input.to.join(', ') : input.to, subject: input.subject, content: input.body, externalId: input.id, receivedAt: (0, adapter_validation_1.timestamp)(input.receivedAt), metadata: input.metadata }, this.source);
    }
};
exports.EmailIngestionAdapter = EmailIngestionAdapter;
exports.EmailIngestionAdapter = EmailIngestionAdapter = __decorate([
    (0, common_1.Injectable)()
], EmailIngestionAdapter);
//# sourceMappingURL=email-ingestion.adapter.js.map