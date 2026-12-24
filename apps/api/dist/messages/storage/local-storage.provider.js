"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LocalStorageProvider = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const node_crypto_1 = require("node:crypto");
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
let LocalStorageProvider = class LocalStorageProvider {
    config;
    constructor(config) {
        this.config = config;
    }
    get root() { return (0, node_path_1.resolve)(this.config.get('LOCAL_STORAGE_PATH', 'var/one-inbox-uploads')); }
    async store(data, extension) {
        try {
            await (0, promises_1.mkdir)(this.root, { recursive: true });
            const storedFilename = `${(0, node_crypto_1.randomUUID)()}${extension}`;
            const storageKey = (0, node_path_1.resolve)(this.root, storedFilename);
            await (0, promises_1.writeFile)(storageKey, data, { flag: 'wx', mode: 0o600 });
            return { storageKey, storedFilename };
        }
        catch {
            throw new common_1.ServiceUnavailableException('Attachment storage is unavailable');
        }
    }
    async retrieve(key) {
        if ((0, node_path_1.resolve)(key) !== (0, node_path_1.resolve)(this.root, (0, node_path_1.basename)(key)))
            throw new common_1.NotFoundException('Attachment file not found');
        try {
            return await (0, promises_1.readFile)(key);
        }
        catch {
            throw new common_1.NotFoundException('Attachment file not found');
        }
    }
    async delete(key) {
        if ((0, node_path_1.resolve)(key) !== (0, node_path_1.resolve)(this.root, (0, node_path_1.basename)(key)))
            throw new common_1.NotFoundException('Attachment file not found');
        try {
            await (0, promises_1.rm)(key, { force: true });
        }
        catch {
            throw new common_1.ServiceUnavailableException('Attachment storage is unavailable');
        }
    }
};
exports.LocalStorageProvider = LocalStorageProvider;
exports.LocalStorageProvider = LocalStorageProvider = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], LocalStorageProvider);
//# sourceMappingURL=local-storage.provider.js.map