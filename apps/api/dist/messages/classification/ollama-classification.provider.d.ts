import { ConfigService } from '@nestjs/config';
import { ClassificationProvider } from './classification.types';
export declare class OllamaClassificationProvider implements ClassificationProvider {
    private readonly config;
    constructor(config: ConfigService);
    classify(input: {
        content: string;
        subject?: string | null;
        sender?: string | null;
    }): Promise<unknown>;
}
