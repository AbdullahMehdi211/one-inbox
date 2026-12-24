import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OllamaClassificationProvider } from './ollama-classification.provider';

describe('OllamaClassificationProvider', () => {
  const departments = ['Finance'];
  const input = { content: 'Please send my payment receipt.' };
  const result = { departmentName: 'Finance', confidence: 0.9, needsReview: false, reason: 'Receipt request', entities: {} };

  afterEach(() => jest.restoreAllMocks());

  it('uses the configured timeout and recovers on a subsequent request after a timeout', async () => {
    const controller = new AbortController();
    const timeout = jest.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(controller.signal);
    const fetchRequest = jest.spyOn(global, 'fetch')
      .mockImplementationOnce(async () => { controller.abort(); throw controller.signal.reason; })
      .mockResolvedValueOnce(new Response(JSON.stringify({ response: JSON.stringify(result) })));
    const provider = new OllamaClassificationProvider(new ConfigService({ OLLAMA_TIMEOUT_MS: '45000' }));

    await expect(provider.classify(input, departments)).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(provider.classify(input, departments)).resolves.toEqual(result);
    expect(timeout).toHaveBeenCalledWith(45000);
    expect(fetchRequest).toHaveBeenCalledTimes(2);
    expect(JSON.parse(String(fetchRequest.mock.calls[1][1]?.body)).model).toBe('qwen2.5:7b');
  });

  it('treats a timeout while reading the response body as retryable', async () => {
    const controller = new AbortController();
    jest.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal);
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => { controller.abort(); throw controller.signal.reason; },
    } as Response);
    const provider = new OllamaClassificationProvider(new ConfigService());
    await expect(provider.classify(input, departments)).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('rejects malformed response JSON as an invalid provider response', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response(JSON.stringify({ response: 'invalid JSON' })));
    const provider = new OllamaClassificationProvider(new ConfigService());
    await expect(provider.classify(input, departments)).rejects.toBeInstanceOf(BadGatewayException);
  });
});
