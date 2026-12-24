import { BadGatewayException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClassificationProvider } from './classification.types';

@Injectable()
export class OllamaClassificationProvider implements ClassificationProvider {
  constructor(private readonly config: ConfigService) {}

  async classify(input: { content: string; subject?: string | null; sender?: string | null }): Promise<unknown> {
    const baseUrl = this.config.get<string>('OLLAMA_BASE_URL', 'http://localhost:11434').replace(/\/$/, '');
    const model = this.config.get<string>('OLLAMA_MODEL', 'qwen2.5:7b');
    let response: Response;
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
    } catch {
      throw new ServiceUnavailableException('Classification provider is unavailable');
    }
    if (!response.ok) {
      if (response.status === 429 || response.status >= 500) throw new ServiceUnavailableException('Classification provider is unavailable');
      throw new BadGatewayException('Classification provider returned an invalid response');
    }
    let body: { response?: unknown };
    try {
      body = await response.json() as { response?: unknown };
    } catch {
      throw new BadGatewayException('Classification provider returned an invalid response');
    }
    if (typeof body.response !== 'string') throw new BadGatewayException('Classification provider returned an invalid response');
    try {
      return JSON.parse(body.response) as unknown;
    } catch {
      throw new BadGatewayException('Classification provider returned an invalid response');
    }
  }
}
