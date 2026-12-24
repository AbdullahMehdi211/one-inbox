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
Object.defineProperty(exports, "__esModule", { value: true });
exports.CreateMessageDto = exports.MessageType = exports.MessageSource = void 0;
const class_validator_1 = require("class-validator");
var MessageSource;
(function (MessageSource) {
    MessageSource["WHATSAPP"] = "WHATSAPP";
    MessageSource["EMAIL"] = "EMAIL";
    MessageSource["SMS"] = "SMS";
    MessageSource["WEB_UPLOAD"] = "WEB_UPLOAD";
    MessageSource["API"] = "API";
})(MessageSource || (exports.MessageSource = MessageSource = {}));
var MessageType;
(function (MessageType) {
    MessageType["TEXT"] = "TEXT";
    MessageType["VOICE"] = "VOICE";
    MessageType["IMAGE"] = "IMAGE";
    MessageType["DOCUMENT"] = "DOCUMENT";
})(MessageType || (exports.MessageType = MessageType = {}));
class CreateMessageDto {
    source;
    type;
    departmentId;
    sender;
    subject;
    content;
    recipient;
    originalLanguage;
    receivedAt;
    metadata;
    mediaUrl;
    externalId;
}
exports.CreateMessageDto = CreateMessageDto;
__decorate([
    (0, class_validator_1.IsEnum)(MessageSource),
    __metadata("design:type", String)
], CreateMessageDto.prototype, "source", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(MessageType),
    __metadata("design:type", String)
], CreateMessageDto.prototype, "type", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], CreateMessageDto.prototype, "departmentId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(255),
    (0, class_validator_1.Matches)(/\S/, { message: 'Sender must not be empty or whitespace only' }),
    __metadata("design:type", String)
], CreateMessageDto.prototype, "sender", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], CreateMessageDto.prototype, "subject", void 0);
__decorate([
    (0, class_validator_1.ValidateIf)((dto) => !dto.type || dto.type === MessageType.TEXT),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(20000),
    (0, class_validator_1.Matches)(/\S/, { message: 'Text messages must not be empty or whitespace only' }),
    __metadata("design:type", String)
], CreateMessageDto.prototype, "content", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(255),
    (0, class_validator_1.Matches)(/\S/, { message: 'Recipient must not be empty or whitespace only' }),
    __metadata("design:type", String)
], CreateMessageDto.prototype, "recipient", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(64),
    __metadata("design:type", String)
], CreateMessageDto.prototype, "originalLanguage", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], CreateMessageDto.prototype, "receivedAt", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsObject)(),
    __metadata("design:type", Object)
], CreateMessageDto.prototype, "metadata", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(2048),
    (0, class_validator_1.Matches)(/\S/, { message: 'Media URL must not be empty or whitespace only' }),
    __metadata("design:type", String)
], CreateMessageDto.prototype, "mediaUrl", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(255),
    (0, class_validator_1.Matches)(/\S/, { message: 'External ID must not be empty or whitespace only' }),
    __metadata("design:type", String)
], CreateMessageDto.prototype, "externalId", void 0);
//# sourceMappingURL=create-message.dto.js.map