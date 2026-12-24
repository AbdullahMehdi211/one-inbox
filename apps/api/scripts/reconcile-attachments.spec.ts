import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { reconcile, isSafeChild, main } from './reconcile-attachments.cjs';

describe('attachment reconciliation', () => {
  let root: string;
  beforeEach(async () => { root = await mkdtemp(join(tmpdir(), 'one-inbox-reconcile-')); });
  afterEach(async () => { await rm(root, { recursive: true, force: true }); });
  const prismaFor = (rows: Array<{ id: string; storageKey: string }>) => ({ messageAttachment: { findMany: jest.fn().mockResolvedValue(rows) } });

  it('counts records with existing files', async () => {
    const file = join(root, '11111111-1111-4111-8111-111111111111.pdf'); await writeFile(file, 'x');
    const result = await reconcile({ prisma: prismaFor([{ id: 'a', storageKey: file }]), root });
    expect(result).toMatchObject({ recordsChecked: 1, existingFiles: 1, missingAttachmentIds: [], orphanedStorageIds: [], changesMade: false });
  });
  it('reports missing database-referenced files and orphaned generated files', async () => {
    await writeFile(join(root, '22222222-2222-4222-8222-222222222222.pdf'), 'x');
    const result = await reconcile({ prisma: prismaFor([{ id: 'missing-id', storageKey: join(root, 'missing-file') }]), root });
    expect(result.missingAttachmentIds).toEqual(['missing-id']);
    expect(result.orphanedStorageIds).toEqual(['22222222-2222-4222-8222-222222222222.pdf']);
  });
  it('is read only and ignores directories and symlinks', async () => {
    const target = join(root, 'outside-target'); const link = join(root, 'linked-file');
    await writeFile(target, 'secret'); await mkdir(join(root, 'directory'));
    try { await symlink(target, link); } catch { return; }
    const result = await reconcile({ prisma: prismaFor([]), root });
    expect(result.orphanedStorageIds).toEqual([]);
    expect(await readFile(target, 'utf8')).toBe('secret');
  });
  it('rejects storage keys outside the configured root', () => {
    expect(isSafeChild(root, resolve(root, '..', 'outside'))).toBe(false);
  });
  it('refuses destructive flags without connecting or changing files', async () => {
    const priorCode = process.exitCode;
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await main(['--delete-orphans']);
    expect(process.exitCode).toBe(2);
    process.exitCode = priorCode;
    error.mockRestore();
  });
  it('treats a missing storage directory as empty and reports referenced files missing', async () => {
    const storageRoot = join(root, 'does-not-exist');
    const result = await reconcile({ prisma: prismaFor([{ id: 'missing-id', storageKey: join(storageRoot, 'file.pdf') }]), root: storageRoot });
    expect(result.missingAttachmentIds).toEqual(['missing-id']);
  });
});
