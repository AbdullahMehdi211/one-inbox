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
exports.WorkspacesService = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../prisma/prisma.service");
let WorkspacesService = class WorkspacesService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async create(userId, dto) {
        const baseSlug = dto.name
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '');
        if (!baseSlug) {
            throw new common_1.ConflictException('Invalid workspace name');
        }
        const slug = `${baseSlug}-${(0, crypto_1.randomUUID)().slice(0, 8)}`;
        const result = await this.prisma.$transaction(async (tx) => {
            const workspace = await tx.workspace.create({
                data: {
                    name: dto.name.trim(),
                    slug,
                    timezone: dto.timezone || 'UTC',
                },
            });
            const defaultDepartments = [
                {
                    name: 'Sales',
                    description: 'Manage sales inquiries and customer orders.',
                },
                {
                    name: 'Finance',
                    description: 'Manage payments, receipts, and financial records.',
                },
                {
                    name: 'Recovery',
                    description: 'Manage outstanding payments and recovery follow-ups.',
                },
                {
                    name: 'Customer Service & Complaints',
                    description: 'Handle customer support requests and complaints.',
                },
                {
                    name: 'Marketing & Leads',
                    description: 'Manage marketing inquiries and potential customers.',
                },
                {
                    name: 'File Transfer & Possession',
                    description: 'Manage file transfers and possession-related requests.',
                },
            ];
            await tx.department.createMany({
                data: defaultDepartments.map((department) => ({
                    ...department,
                    workspaceId: workspace.id,
                })),
            });
            const membership = await tx.workspaceMember.create({
                data: {
                    userId,
                    workspaceId: workspace.id,
                    role: 'OWNER',
                    status: 'ACTIVE',
                },
            });
            return { workspace, membership };
        });
        return {
            message: 'Workspace created successfully',
            workspace: result.workspace,
            role: result.membership.role,
        };
    }
    async findAll(userId) {
        return this.prisma.workspace.findMany({
            where: {
                members: {
                    some: {
                        userId,
                        status: 'ACTIVE',
                    },
                },
            },
            include: {
                members: {
                    where: {
                        userId,
                        status: 'ACTIVE',
                    },
                    select: {
                        role: true,
                        status: true,
                        joinedAt: true,
                    },
                },
            },
            orderBy: {
                createdAt: 'desc',
            },
        });
    }
    async findOne(userId, workspaceId) {
        const membership = await this.prisma.workspaceMember.findUnique({
            where: {
                userId_workspaceId: {
                    userId,
                    workspaceId,
                },
            },
            include: {
                workspace: true,
            },
        });
        if (!membership || membership.status !== 'ACTIVE') {
            throw new common_1.NotFoundException('Workspace not found');
        }
        return {
            workspace: membership.workspace,
            membership: {
                role: membership.role,
                status: membership.status,
                joinedAt: membership.joinedAt,
            },
        };
    }
    async findMembers(userId, workspaceId) {
        const currentMembership = await this.prisma.workspaceMember.findUnique({
            where: {
                userId_workspaceId: {
                    userId,
                    workspaceId,
                },
            },
        });
        if (!currentMembership || currentMembership.status !== 'ACTIVE') {
            throw new common_1.NotFoundException('Workspace not found');
        }
        return this.prisma.workspaceMember.findMany({
            where: {
                workspaceId,
                status: 'ACTIVE',
            },
            select: {
                id: true,
                role: true,
                status: true,
                joinedAt: true,
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
            },
            orderBy: {
                joinedAt: 'asc',
            },
        });
    }
    async addMember(userId, workspaceId, dto) {
        const currentMembership = await this.prisma.workspaceMember.findUnique({
            where: {
                userId_workspaceId: {
                    userId,
                    workspaceId,
                },
            },
        });
        if (!currentMembership || currentMembership.status !== 'ACTIVE') {
            throw new common_1.NotFoundException('Workspace not found');
        }
        if (currentMembership.role !== 'OWNER' &&
            currentMembership.role !== 'ADMIN') {
            throw new common_1.ForbiddenException('You do not have permission to add members');
        }
        const email = dto.email.trim().toLowerCase();
        const user = await this.prisma.user.findUnique({
            where: { email },
        });
        if (!user || user.status !== 'ACTIVE') {
            throw new common_1.NotFoundException('Active user not found');
        }
        const existingMembership = await this.prisma.workspaceMember.findUnique({
            where: {
                userId_workspaceId: {
                    userId: user.id,
                    workspaceId,
                },
            },
        });
        if (existingMembership) {
            throw new common_1.ConflictException('User is already a member of this workspace');
        }
        const membership = await this.prisma.workspaceMember.create({
            data: {
                userId: user.id,
                workspaceId,
                role: 'AGENT',
                status: 'ACTIVE',
            },
            select: {
                id: true,
                role: true,
                status: true,
                joinedAt: true,
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
            },
        });
        return {
            message: 'Member added successfully',
            membership,
        };
    }
    async removeMember(userId, workspaceId, memberId) {
        const currentMembership = await this.prisma.workspaceMember.findUnique({
            where: {
                userId_workspaceId: {
                    userId,
                    workspaceId,
                },
            },
        });
        if (!currentMembership || currentMembership.status !== 'ACTIVE') {
            throw new common_1.NotFoundException('Workspace not found');
        }
        if (currentMembership.role !== 'OWNER' &&
            currentMembership.role !== 'ADMIN') {
            throw new common_1.ForbiddenException('You do not have permission to remove members');
        }
        const targetMembership = await this.prisma.workspaceMember.findFirst({
            where: {
                id: memberId,
                workspaceId,
                status: 'ACTIVE',
            },
        });
        if (!targetMembership) {
            throw new common_1.NotFoundException('Member not found');
        }
        if (targetMembership.userId === userId) {
            throw new common_1.ForbiddenException('You cannot remove yourself');
        }
        if (targetMembership.role === 'OWNER') {
            throw new common_1.ForbiddenException('Workspace owner cannot be removed');
        }
        if (currentMembership.role === 'ADMIN' &&
            targetMembership.role === 'ADMIN') {
            throw new common_1.ForbiddenException('Admins cannot remove other admins');
        }
        await this.prisma.workspaceMember.update({
            where: {
                id: memberId,
            },
            data: {
                status: 'SUSPENDED',
            },
        });
        return {
            message: 'Member removed successfully',
        };
    }
    async updateMemberRole(userId, workspaceId, memberId, dto) {
        const currentMembership = await this.prisma.workspaceMember.findUnique({
            where: {
                userId_workspaceId: {
                    userId,
                    workspaceId,
                },
            },
        });
        if (!currentMembership ||
            currentMembership.status !== 'ACTIVE') {
            throw new common_1.NotFoundException('Workspace not found');
        }
        if (currentMembership.role !== 'OWNER' &&
            currentMembership.role !== 'ADMIN') {
            throw new common_1.ForbiddenException('You do not have permission to change member roles');
        }
        const targetMembership = await this.prisma.workspaceMember.findFirst({
            where: {
                id: memberId,
                workspaceId,
                status: 'ACTIVE',
            },
        });
        if (!targetMembership) {
            throw new common_1.NotFoundException('Member not found');
        }
        if (targetMembership.role === 'OWNER') {
            throw new common_1.ForbiddenException('Workspace owner role cannot be changed');
        }
        if (targetMembership.userId === userId) {
            throw new common_1.ForbiddenException('You cannot change your own role');
        }
        if (currentMembership.role === 'ADMIN' &&
            targetMembership.role === 'ADMIN') {
            throw new common_1.ForbiddenException('Admins cannot change another admin role');
        }
        if (targetMembership.role === dto.role) {
            throw new common_1.ConflictException(`Member already has the ${dto.role} role`);
        }
        const updatedMembership = await this.prisma.workspaceMember.update({
            where: {
                id: memberId,
            },
            data: {
                role: dto.role,
            },
            select: {
                id: true,
                role: true,
                status: true,
                joinedAt: true,
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
            },
        });
        return {
            message: 'Member role updated successfully',
            membership: updatedMembership,
        };
    }
};
exports.WorkspacesService = WorkspacesService;
exports.WorkspacesService = WorkspacesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], WorkspacesService);
//# sourceMappingURL=workspaces.service.js.map