import { BadGatewayException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClassificationProvider } from './classification.types';
import { departmentGuidance } from './classification-departments';

export function buildClassificationPrompt(input: { content: string; subject?: string | null; sender?: string | null }, departments: string[]): string {
  const guidance = Object.entries(departmentGuidance)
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

@Injectable()
export class OllamaClassificationProvider implements ClassificationProvider {
  private readonly logger = new Logger(OllamaClassificationProvider.name);
  constructor(private readonly config: ConfigService) {}

  async classify(input: { content: string; subject?: string | null; sender?: string | null }, departments: string[]): Promise<unknown> {
    const baseUrl = this.config.get<string>('OLLAMA_BASE_URL', 'http://localhost:11434').replace(/\/$/, '');
    const model = this.config.get<string>('OLLAMA_MODEL', 'qwen2.5:7b');
    const timeoutMs = Number(this.config.get<string>('OLLAMA_TIMEOUT_MS', '120000'));
    const signal = AbortSignal.timeout(timeoutMs);
    const startedAt = Date.now();
    let response: Response;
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
    } catch {
      this.logger.warn(JSON.stringify({ event: 'ollama_request_failed', category: signal.aborted ? 'timeout' : 'unavailable', elapsedMs: Date.now() - startedAt }));
      throw new ServiceUnavailableException('Classification provider is unavailable');
    }
    if (!response.ok) {
      if (response.status === 429 || response.status >= 500) throw new ServiceUnavailableException('Classification provider is unavailable');
      throw new BadGatewayException('Classification provider returned an invalid response');
    }
    let body: { response?: unknown; load_duration?: unknown; prompt_eval_duration?: unknown; eval_duration?: unknown };
    try {
      body = await response.json() as { response?: unknown };
    } catch {
      if (signal.aborted) {
        this.logger.warn(JSON.stringify({ event: 'ollama_request_failed', category: 'timeout', elapsedMs: Date.now() - startedAt }));
        throw new ServiceUnavailableException('Classification provider is unavailable');
      }
      throw new BadGatewayException('Classification provider returned an invalid response');
    }
    if (!body || typeof body !== 'object') throw new BadGatewayException('Classification provider returned an invalid response');
    const durationMs = (value: unknown) => typeof value === 'number' ? Math.round(value / 1_000_000) : undefined;
    this.logger.log(JSON.stringify({ event: 'ollama_request_completed', elapsedMs: Date.now() - startedAt,
      loadMs: durationMs(body.load_duration), promptMs: durationMs(body.prompt_eval_duration), inferenceMs: durationMs(body.eval_duration) }));
    if (typeof body.response !== 'string') throw new BadGatewayException('Classification provider returned an invalid response');
    try {
      return JSON.parse(body.response) as unknown;
    } catch {
      throw new BadGatewayException('Classification provider returned an invalid response');
    }
  }
}
