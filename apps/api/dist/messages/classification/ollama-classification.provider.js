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
var OllamaClassificationProvider_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.OllamaClassificationProvider = void 0;
exports.buildClassificationPrompt = buildClassificationPrompt;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const classification_departments_1 = require("./classification-departments");
function buildClassificationPrompt(input, departments) {
    const guidance = Object.entries(classification_departments_1.departmentGuidance)
        .filter(([name]) => departments.includes(name))
        .map(([name, description]) => `- ${name}: ${description}`)
        .join('\n');
    return `Classify the intent of this English or Roman Urdu inbox message.
Choose exactly one of the available departments below, using its name verbatim.
${guidance}
Use the main requested action to distinguish departments. If several intents compete, context is missing, or no available department clearly fits, choose the closest available department and set needsReview to true. Explain the uncertainty in reason and lower confidence. Set needsReview to false only when the evidence clearly supports the choice.
Confidence must be a number from 0 to 1 reflecting the strength of the evidence. Return JSON only with this shape: {"departmentName":"...","confidence":0.0,"needsReview":false,"reason":"...","entities":{}}. Entities must be an object with string values. Do not return IDs.
Message data: ${JSON.stringify(input)}`;
}
let OllamaClassificationProvider = OllamaClassificationProvider_1 = class OllamaClassificationProvider {
    config;
    logger = new common_1.Logger(OllamaClassificationProvider_1.name);
    constructor(config) {
        this.config = config;
    }
    async classify(input, departments) {
        const baseUrl = this.config.get('OLLAMA_BASE_URL', 'http://localhost:11434').replace(/\/$/, '');
        const model = this.config.get('OLLAMA_MODEL', 'qwen2.5:7b');
        const timeoutMs = Number(this.config.get('OLLAMA_TIMEOUT_MS', '120000'));
        const signal = AbortSignal.timeout(timeoutMs);
        const startedAt = Date.now();
        let response;
        try {
            response = await fetch(`${baseUrl}/api/generate`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    model,
                    stream: false,
                    format: 'json',
                    prompt: buildClassificationPrompt(input, departments),
                }),
                signal,
            });
        }
        catch {
            this.logger.warn(JSON.stringify({ event: 'ollama_request_failed', category: signal.aborted ? 'timeout' : 'unavailable', elapsedMs: Date.now() - startedAt }));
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
            if (signal.aborted) {
                this.logger.warn(JSON.stringify({ event: 'ollama_request_failed', category: 'timeout', elapsedMs: Date.now() - startedAt }));
                throw new common_1.ServiceUnavailableException('Classification provider is unavailable');
            }
            throw new common_1.BadGatewayException('Classification provider returned an invalid response');
        }
        if (!body || typeof body !== 'object')
            throw new common_1.BadGatewayException('Classification provider returned an invalid response');
        const durationMs = (value) => typeof value === 'number' ? Math.round(value / 1_000_000) : undefined;
        this.logger.log(JSON.stringify({ event: 'ollama_request_completed', elapsedMs: Date.now() - startedAt,
            loadMs: durationMs(body.load_duration), promptMs: durationMs(body.prompt_eval_duration), inferenceMs: durationMs(body.eval_duration) }));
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
exports.OllamaClassificationProvider = OllamaClassificationProvider = OllamaClassificationProvider_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], OllamaClassificationProvider);
//# sourceMappingURL=ollama-classification.provider.js.map