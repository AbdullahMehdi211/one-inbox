import { ConfigService } from '@nestjs/config';
import { StorageProvider, StoredFile } from './storage.types';
export declare class LocalStorageProvider implements StorageProvider {
    private readonly config;
    constructor(config: ConfigService);
    private get root();
    store(data: Buffer, extension: string): Promise<StoredFile>;
    retrieve(key: string): Promise<Buffer>;
    delete(key: string): Promise<void>;
}
