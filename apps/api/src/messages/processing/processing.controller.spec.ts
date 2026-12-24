import { ProcessingController } from './processing.controller';

describe('ProcessingController', () => {
  it('routes status, failed-job pagination, and retry with the authenticated user and URL workspace', async () => {
    const processing = { status: jest.fn(), failed: jest.fn(), retry: jest.fn() };
    const controller = new ProcessingController(processing as any);
    const request = { user: { id: 'jwt-user' } };

    await controller.status(request, 'workspace-1', 'message-1');
    await controller.failed(request, 'workspace-1', { page: 2, limit: 10 });
    await controller.retry(request, 'workspace-1', 'message-1');

    expect(processing.status).toHaveBeenCalledWith('jwt-user', 'workspace-1', 'message-1');
    expect(processing.failed).toHaveBeenCalledWith('jwt-user', 'workspace-1', { page: 2, limit: 10 });
    expect(processing.retry).toHaveBeenCalledWith('jwt-user', 'workspace-1', 'message-1');
  });
});
