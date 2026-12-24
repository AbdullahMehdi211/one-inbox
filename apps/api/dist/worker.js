"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const app_module_1 = require("./app.module");
async function bootstrapWorker() {
    const app = await core_1.NestFactory.createApplicationContext(app_module_1.AppModule);
    app.enableShutdownHooks();
    new common_1.Logger('MessageWorkerBootstrap').log('Background message worker started');
}
void bootstrapWorker();
//# sourceMappingURL=worker.js.map