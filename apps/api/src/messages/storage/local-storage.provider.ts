import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve, basename } from 'node:path';
import { StorageProvider, StoredFile } from './storage.types';

@Injectable()
export class LocalStorageProvider implements StorageProvider {
  constructor(private readonly config: ConfigService) {}
  private get root() { return resolve(this.config.get<string>('LOCAL_STORAGE_PATH', 'var/one-inbox-uploads')); }
  async store(data: Buffer, extension: string): Promise<StoredFile> {
    try {
      await mkdir(this.root, { recursive: true });
      const storedFilename = `${randomUUID()}${extension}`;
      const storageKey = resolve(this.root, storedFilename);
      await writeFile(storageKey, data, { flag: 'wx', mode: 0o600 });
      return { storageKey, storedFilename };
    } catch { throw new ServiceUnavailableException('Attachment storage is unavailable'); }
  }
  async retrieve(key: string): Promise<Buffer> {
    if (resolve(key) !== resolve(this.root, basename(key))) throw new NotFoundException('Attachment file not found');
    try { return await readFile(key); } catch { throw new NotFoundException('Attachment file not found'); }
  }
  async delete(key: string): Promise<void> {
    if (resolve(key) !== resolve(this.root, basename(key))) throw new NotFoundException('Attachment file not found');
    try { await rm(key, { force: true }); } catch { throw new ServiceUnavailableException('Attachment storage is unavailable'); }
  }
}
