import { ConfigService } from '@nestjs/config';
import { ClassificationProvider } from './classification.types';
export declare function buildClassificationPrompt(input: {
    content: string;
    subject?: string | null;
    sender?: string | null;
}, departments: string[]): string;
export declare class OllamaClassificationProvider implements ClassificationProvider {
    private readonly config;
    private readonly logger;
    constructor(config: ConfigService);
    classify(input: {
        content: string;
        subject?: string | null;
        sender?: string | null;
    }, departments: string[]): Promise<unknown>;
}
