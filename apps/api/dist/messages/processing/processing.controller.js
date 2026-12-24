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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProcessingController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../../auth/jwt-auth/jwt-auth.guard");
const processing_jobs_service_1 = require("./processing-jobs.service");
const list_failed_processing_query_dto_1 = require("./list-failed-processing-query.dto");
let ProcessingController = class ProcessingController {
    processing;
    constructor(processing) {
        this.processing = processing;
    }
    status(request, workspaceId, messageId) {
        return this.processing.status(request.user.id, workspaceId, messageId);
    }
    failed(request, workspaceId, query) {
        return this.processing.failed(request.user.id, workspaceId, query);
    }
    retry(request, workspaceId, messageId) {
        return this.processing.retry(request.user.id, workspaceId, messageId);
    }
};
exports.ProcessingController = ProcessingController;
__decorate([
    (0, common_1.Get)('messages/:messageId/processing'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('workspaceId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Param)('messageId', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], ProcessingController.prototype, "status", null);
__decorate([
    (0, common_1.Get)('processing/failed'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('workspaceId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, list_failed_processing_query_dto_1.ListFailedProcessingQueryDto]),
    __metadata("design:returntype", void 0)
], ProcessingController.prototype, "failed", null);
__decorate([
    (0, common_1.Post)('messages/:messageId/processing/retry'),
    __param(0, (0, common_1.Request)()),
    __param(1, (0, common_1.Param)('workspaceId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Param)('messageId', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], ProcessingController.prototype, "retry", null);
exports.ProcessingController = ProcessingController = __decorate([
    (0, common_1.Controller)('workspaces/:workspaceId'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [processing_jobs_service_1.ProcessingJobsService])
], ProcessingController);
//# sourceMappingURL=processing.controller.js.map