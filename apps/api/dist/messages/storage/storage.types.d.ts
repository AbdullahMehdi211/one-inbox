export declare const STORAGE_PROVIDER: unique symbol;
export interface StoredFile {
    storageKey: string;
    storedFilename: string;
}
export interface StorageProvider {
    store(data: Buffer, extension: string): Promise<StoredFile>;
    retrieve(key: string): Promise<Buffer>;
    delete(key: string): Promise<void>;
}
