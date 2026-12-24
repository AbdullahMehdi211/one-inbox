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
exports.DepartmentsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
let DepartmentsService = class DepartmentsService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getMembership(userId, workspaceId) {
        const membership = await this.prisma.workspaceMember.findUnique({
            where: {
                userId_workspaceId: {
                    userId,
                    workspaceId,
                },
            },
        });
        if (!membership || membership.status !== 'ACTIVE') {
            throw new common_1.NotFoundException('Workspace not found');
        }
        return membership;
    }
    async findAll(userId, workspaceId) {
        await this.getMembership(userId, workspaceId);
        return this.prisma.department.findMany({
            where: {
                workspaceId,
            },
            orderBy: {
                name: 'asc',
            },
        });
    }
    async findOne(userId, workspaceId, departmentId) {
        await this.getMembership(userId, workspaceId);
        const department = await this.prisma.department.findFirst({
            where: {
                id: departmentId,
                workspaceId,
            },
            include: {
                _count: {
                    select: {
                        messages: true,
                    },
                },
            },
        });
        if (!department) {
            throw new common_1.NotFoundException('Department not found');
        }
        return department;
    }
    async update(userId, workspaceId, departmentId, dto) {
        const membership = await this.getMembership(userId, workspaceId);
        if (membership.role !== 'OWNER' &&
            membership.role !== 'ADMIN') {
            throw new common_1.ForbiddenException('Only workspace owners and admins can manage departments');
        }
        const department = await this.prisma.department.findFirst({
            where: {
                id: departmentId,
                workspaceId,
            },
        });
        if (!department) {
            throw new common_1.NotFoundException('Department not found');
        }
        if (department.isActive === dto.isActive) {
            return {
                message: `Department is already ${dto.isActive ? 'active' : 'inactive'}`,
                department,
            };
        }
        const updatedDepartment = await this.prisma.department.update({
            where: {
                id: departmentId,
            },
            data: {
                isActive: dto.isActive,
            },
        });
        return {
            message: `Department ${dto.isActive ? 'activated' : 'deactivated'} successfully`,
            department: updatedDepartment,
        };
    }
};
exports.DepartmentsService = DepartmentsService;
exports.DepartmentsService = DepartmentsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], DepartmentsService);
//# sourceMappingURL=departments.service.js.map