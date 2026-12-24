import { PrismaService } from '../prisma/prisma.service';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { AddMemberDto } from './dto/add-member.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
export declare class WorkspacesService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    create(userId: string, dto: CreateWorkspaceDto): Promise<{
        message: string;
        workspace: {
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            timezone: string;
            slug: string;
        };
        role: import("@prisma/client").$Enums.WorkspaceRole;
    }>;
    findAll(userId: string): Promise<({
        members: {
            status: import("@prisma/client").$Enums.MembershipStatus;
            role: import("@prisma/client").$Enums.WorkspaceRole;
            joinedAt: Date;
        }[];
    } & {
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        timezone: string;
        slug: string;
    })[]>;
    findOne(userId: string, workspaceId: string): Promise<{
        workspace: {
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            timezone: string;
            slug: string;
        };
        membership: {
            role: import("@prisma/client").$Enums.WorkspaceRole;
            status: "ACTIVE";
            joinedAt: Date;
        };
    }>;
    findMembers(userId: string, workspaceId: string): Promise<{
        user: {
            id: string;
            email: string;
            name: string;
        };
        id: string;
        status: import("@prisma/client").$Enums.MembershipStatus;
        role: import("@prisma/client").$Enums.WorkspaceRole;
        joinedAt: Date;
    }[]>;
    addMember(userId: string, workspaceId: string, dto: AddMemberDto): Promise<{
        message: string;
        membership: {
            user: {
                id: string;
                email: string;
                name: string;
            };
            id: string;
            status: import("@prisma/client").$Enums.MembershipStatus;
            role: import("@prisma/client").$Enums.WorkspaceRole;
            joinedAt: Date;
        };
    }>;
    removeMember(userId: string, workspaceId: string, memberId: string): Promise<{
        message: string;
    }>;
    updateMemberRole(userId: string, workspaceId: string, memberId: string, dto: UpdateMemberRoleDto): Promise<{
        message: string;
        membership: {
            user: {
                id: string;
                email: string;
                name: string;
            };
            id: string;
            status: import("@prisma/client").$Enums.MembershipStatus;
            role: import("@prisma/client").$Enums.WorkspaceRole;
            joinedAt: Date;
        };
    }>;
}
