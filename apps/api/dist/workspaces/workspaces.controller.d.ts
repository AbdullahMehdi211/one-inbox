import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
import { WorkspacesService } from './workspaces.service';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { AddMemberDto } from './dto/add-member.dto';
export declare class WorkspacesController {
    private readonly workspacesService;
    constructor(workspacesService: WorkspacesService);
    findAll(req: {
        user: {
            id: string;
        };
    }): Promise<({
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
    findMembers(req: {
        user: {
            id: string;
        };
    }, workspaceId: string): Promise<{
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
    addMember(req: {
        user: {
            id: string;
        };
    }, workspaceId: string, dto: AddMemberDto): Promise<{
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
    findOne(req: {
        user: {
            id: string;
        };
    }, workspaceId: string): Promise<{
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
    removeMember(req: {
        user: {
            id: string;
        };
    }, workspaceId: string, memberId: string): Promise<{
        message: string;
    }>;
    create(req: {
        user: {
            id: string;
        };
    }, dto: CreateWorkspaceDto): Promise<{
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
    updateMemberRole(req: {
        user: {
            id: string;
        };
    }, workspaceId: string, memberId: string, dto: UpdateMemberRoleDto): Promise<{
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
