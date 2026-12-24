export interface ClassificationResult {
    departmentName: string;
    confidence: number;
    needsReview: boolean;
    reason: string;
    entities: Record<string, string>;
}
export declare const CLASSIFICATION_PROVIDER: unique symbol;
export interface ClassificationProvider {
    classify(input: {
        content: string;
        subject?: string | null;
        sender?: string | null;
    }, departments: string[]): Promise<unknown>;
}
