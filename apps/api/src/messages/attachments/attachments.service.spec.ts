import { BadRequestException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { AttachmentsService } from './attachments.service';

describe('AttachmentsService', () => {
  let service: AttachmentsService;
  let prisma: any;
  let storage: any;
  let record: jest.Mock;
  beforeEach(() => {
    const tx: any = { messageAttachment: { create: jest.fn().mockResolvedValue({ id: 'attachment-1', originalFilename: 'file.pdf' }), delete: jest.fn() }, messageActivity: { create: jest.fn() } };
    prisma = { workspaceMember: { findUnique: jest.fn().mockResolvedValue({ status: 'ACTIVE' }) }, inboxMessage: { findFirst: jest.fn().mockResolvedValue({ id: 'message-1' }) }, messageAttachment: { findMany: jest.fn().mockResolvedValue([]), findFirst: jest.fn().mockResolvedValue({ id: 'attachment-1', storageKey: 'root/key.pdf', originalFilename: 'file.pdf', mimeType: 'application/pdf', sizeBytes: 3 }) }, $transaction: jest.fn(async (fn: any) => fn(tx)), tx };
    storage = { store: jest.fn().mockResolvedValue({ storedFilename: 'random.pdf', storageKey: 'root/key.pdf' }), retrieve: jest.fn().mockResolvedValue(Buffer.from('%PDF-')), delete: jest.fn().mockResolvedValue(undefined) };
    record = jest.fn(async (client, data) => client.messageActivity.create({ data }));
    service = new AttachmentsService(prisma, { record } as any, storage);
  });
  const file = { originalname: '../invoice.pdf', mimetype: 'application/pdf', size: 5, buffer: Buffer.from('%PDF-hello') };
  it('uploads metadata and records safe audit data', async () => {
    await service.upload('user', 'workspace', 'message-1', file);
    expect(prisma.tx.messageAttachment.create).toHaveBeenCalled();
    expect(record.mock.calls[0][1].metadata).not.toHaveProperty('content');
    expect(record.mock.calls[0][1].metadata).not.toHaveProperty('storageKey');
  });
  it('cleans stored file when metadata transaction fails', async () => {
    prisma.$transaction.mockRejectedValueOnce(new Error('database failure'));
    await expect(service.upload('user', 'workspace', 'message-1', file)).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(storage.delete).toHaveBeenCalledWith('root/key.pdf');
  });
  it('rejects empty and spoofed files', async () => {
    await expect(service.upload('user', 'workspace', 'message-1', { ...file, size: 0, buffer: Buffer.alloc(0) })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.upload('user', 'workspace', 'message-1', { ...file, mimetype: 'image/png' })).rejects.toBeInstanceOf(BadRequestException);
  });
  it('rejects an unsupported extension and invalid signature', async () => {
    await expect(service.upload('user', 'workspace', 'message-1', { ...file, originalname: 'file.exe' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.upload('user', 'workspace', 'message-1', { ...file, buffer: Buffer.from('not a pdf') })).rejects.toBeInstanceOf(BadRequestException);
  });
  it('denies inactive workspace members and cross-workspace messages', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue({ status: 'SUSPENDED' });
    await expect(service.list('user', 'workspace', 'message-1')).rejects.toBeInstanceOf(NotFoundException);
    prisma.workspaceMember.findUnique.mockResolvedValue({ status: 'ACTIVE' });
    prisma.inboxMessage.findFirst.mockResolvedValue(null);
    await expect(service.list('user', 'workspace', 'message-1')).rejects.toBeInstanceOf(NotFoundException);
  });
  it('does not access an attachment through a different parent message', async () => {
    prisma.messageAttachment.findFirst.mockResolvedValue(null);
    await expect(service.download('user', 'workspace', 'other-message', 'attachment-1')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.messageAttachment.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'attachment-1', messageId: 'other-message' } }));
  });
  it('lists only public metadata and handles missing physical file on download', async () => {
    await service.list('user', 'workspace', 'message-1');
    expect(prisma.messageAttachment.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { messageId: 'message-1' } }));
    storage.retrieve.mockRejectedValue(new NotFoundException());
    await expect(service.download('user', 'workspace', 'message-1', 'attachment-1')).rejects.toBeInstanceOf(NotFoundException);
  });
  it('records deletion in the same transaction', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue({ status: 'ACTIVE', role: 'ADMIN' });
    await service.delete('user', 'workspace', 'message-1', 'attachment-1');
    expect(prisma.tx.messageAttachment.delete).toHaveBeenCalledWith({ where: { id: 'attachment-1' } });
    expect(record.mock.calls.at(-1)?.[1].action).toBe('ATTACHMENT_DELETED');
  });
  it('rejects a non-uploader agent deleting an attachment', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue({ status: 'ACTIVE', role: 'AGENT' });
    prisma.messageAttachment.findFirst.mockResolvedValue({ id: 'attachment-1', uploadedById: 'other', storageKey: 'root/key.pdf' });
    await expect(service.delete('user', 'workspace', 'message-1', 'attachment-1')).rejects.toThrow('permission');
    expect(storage.delete).not.toHaveBeenCalled();
  });
  it('sanitizes path traversal in the display filename', async () => {
    await service.upload('user', 'workspace', 'message-1', file);
    expect(prisma.tx.messageAttachment.create.mock.calls[0][0].data.originalFilename).toBe('invoice.pdf');
  });
  it('keeps the file when the database transaction fails', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue({ status: 'ACTIVE', role: 'ADMIN' });
    prisma.$transaction.mockRejectedValueOnce(new Error('database failure'));
    await expect(service.delete('user', 'workspace', 'message-1', 'attachment-1')).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(storage.delete).not.toHaveBeenCalled();
  });
  it('cleans up only after the transaction completes', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue({ status: 'ACTIVE', role: 'ADMIN' });
    let committed = false;
    prisma.$transaction.mockImplementationOnce(async (fn: any) => {
      const result = await fn(prisma.tx);
      expect(storage.delete).not.toHaveBeenCalled();
      committed = true;
      return result;
    });
    storage.delete.mockImplementationOnce(async () => { expect(committed).toBe(true); });
    await service.delete('user', 'workspace', 'message-1', 'attachment-1');
    expect(storage.delete).toHaveBeenCalledWith('root/key.pdf');
  });
  it('returns success after commit if file cleanup fails or the file is missing', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue({ status: 'ACTIVE', role: 'ADMIN' });
    storage.delete.mockRejectedValue(new Error('filesystem failure'));
    await expect(service.delete('user', 'workspace', 'message-1', 'attachment-1')).resolves.toEqual({ message: 'Attachment deleted successfully' });
    expect(prisma.tx.messageAttachment.delete).toHaveBeenCalled();
  });
  it('does not delete files for a different workspace', async () => {
    prisma.inboxMessage.findFirst.mockResolvedValue(null);
    await expect(service.delete('user', 'workspace', 'message-1', 'attachment-1')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(storage.delete).not.toHaveBeenCalled();
  });
});
