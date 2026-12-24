import { MessageActivityService } from './message-activity.service';

describe('MessageActivityService', () => {
  it('records activity through the supplied Prisma transaction client', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'activity-1' });
    const service = new MessageActivityService();
    const event = { workspaceId: 'workspace-1', messageId: 'message-1', performedById: null, action: 'CREATED' as const, description: 'Message created' };
    await service.record({ messageActivity: { create } } as any, event);
    expect(create).toHaveBeenCalledWith({ data: event });
  });
});
