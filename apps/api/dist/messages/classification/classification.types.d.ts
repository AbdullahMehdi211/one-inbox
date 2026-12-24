export interface ClassificationResult {
    departmentName: string;
    confidence: number;
    reason: string;
    entities: Record<string, string>;
}
export declare const CLASSIFICATION_PROVIDER: unique symbol;
export interface ClassificationProvider {
    classify(input: {
        content: string;
        subject?: string | null;
        sender?: string | null;
    }): Promise<unknown>;
}
