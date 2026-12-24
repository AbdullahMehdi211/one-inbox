export interface ClassificationResult {
  departmentName: string;
  confidence: number;
  needsReview: boolean;
  reason: string;
  entities: Record<string, string>;
}

export const CLASSIFICATION_PROVIDER = Symbol('CLASSIFICATION_PROVIDER');

export interface ClassificationProvider {
  classify(input: { content: string; subject?: string | null; sender?: string | null }, departments: string[]): Promise<unknown>;
}
