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
exports.OllamaClassificationProvider = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
let OllamaClassificationProvider = class OllamaClassificationProvider {
    config;
    constructor(config) {
        this.config = config;
    }
    async classify(input) {
        const baseUrl = this.config.get('OLLAMA_BASE_URL', 'http://localhost:11434').replace(/\/$/, '');
        const model = this.config.get('OLLAMA_MODEL', 'qwen2.5:7b');
        let response;
        try {
            response = await fetch(`${baseUrl}/api/generate`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    model,
                    stream: false,
                    format: 'json',
                    prompt: `Classify this English or Roman Urdu inbox message into one department: Sales, Finance, Recovery, Customer Service & Complaints, Marketing & Leads, File Transfer & Possession. Return JSON only: {"departmentName":"...","confidence":0.0,"reason":"...","entities":{}}. Do not return IDs. Message: ${JSON.stringify(input)}`,
                }),
                signal: AbortSignal.timeout(15_000),
            });
        }
        catch {
            throw new common_1.ServiceUnavailableException('Classification provider is unavailable');
        }
        if (!response.ok) {
            if (response.status === 429 || response.status >= 500)
                throw new common_1.ServiceUnavailableException('Classification provider is unavailable');
            throw new common_1.BadGatewayException('Classification provider returned an invalid response');
        }
        let body;
        try {
            body = await response.json();
        }
        catch {
            throw new common_1.BadGatewayException('Classification provider returned an invalid response');
        }
        if (typeof body.response !== 'string')
            throw new common_1.BadGatewayException('Classification provider returned an invalid response');
        try {
            return JSON.parse(body.response);
        }
        catch {
            throw new common_1.BadGatewayException('Classification provider returned an invalid response');
        }
    }
};
exports.OllamaClassificationProvider = OllamaClassificationProvider;
exports.OllamaClassificationProvider = OllamaClassificationProvider = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], OllamaClassificationProvider);
//# sourceMappingURL=ollama-classification.provider.js.map