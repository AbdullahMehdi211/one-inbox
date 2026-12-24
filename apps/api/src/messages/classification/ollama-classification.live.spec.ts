import { ConfigService } from '@nestjs/config';
import { allowedDepartments } from './classification-departments';
import { OllamaClassificationProvider } from './ollama-classification.provider';

// Opt in when the configured Ollama instance is available.
const liveDescribe = process.env.OLLAMA_LIVE_TESTS === 'true' ? describe : describe.skip;
const liveTestTimeoutMs = Number(process.env.OLLAMA_TIMEOUT_MS ?? 120000) + 30000;

liveDescribe('Ollama department classification', () => {
  const provider = new OllamaClassificationProvider(new ConfigService());

  it.each([
    ['Please quote the price of two apartments.', 'Sales'],
    ['Please send the invoice and receipt for my payment.', 'Finance'],
    ['Your installment is overdue. Please arrange payment.', 'Recovery'],
    ['The lift is broken and my complaint remains unresolved.', 'Customer Service & Complaints'],
    ['Can we run an advertising campaign to generate leads?', 'Marketing & Leads'],
    ['How do I transfer my property file and collect possession?', 'File Transfer & Possession'],
  ])('classifies %s', async (content, departmentName) => {
    const result = await provider.classify({ content }, allowedDepartments) as Record<string, unknown>;
    expect(result.departmentName).toBe(departmentName);
    expect(result.needsReview).toBe(false);
    expect(typeof result.confidence).toBe('number');
    expect(result.confidence).toBeGreaterThanOrEqual(0);
    expect(result.confidence).toBeLessThanOrEqual(1);
    expect(typeof result.reason).toBe('string');
    expect(result.entities).toEqual(expect.any(Object));
  }, liveTestTimeoutMs);

  it('flags an ambiguous request for review', async () => {
    const result = await provider.classify({ content: 'Please help with my file or payment, I am not sure which team.' }, allowedDepartments) as Record<string, unknown>;
    expect(result.needsReview).toBe(true);
  }, liveTestTimeoutMs);
});
