"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MessageIngestionService = void 0;
const common_1 = require("@nestjs/common");
const normalized_message_1 = require("./normalized-message");
let MessageIngestionService = class MessageIngestionService {
    normalize(dto) {
        try {
            return (0, normalized_message_1.normalizeMessage)(dto);
        }
        catch {
            throw new common_1.BadRequestException('Message metadata is invalid or too large');
        }
    }
};
exports.MessageIngestionService = MessageIngestionService;
exports.MessageIngestionService = MessageIngestionService = __decorate([
    (0, common_1.Injectable)()
], MessageIngestionService);
//# sourceMappingURL=message-ingestion.service.js.map