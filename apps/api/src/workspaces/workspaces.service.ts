
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';

import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { AddMemberDto } from './dto/add-member.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';

@Injectable()
export class WorkspacesService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // Create workspace with default departments and OWNER membership
  async create(userId: string, dto: CreateWorkspaceDto) {
    const baseSlug = dto.name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    if (!baseSlug) {
      throw new ConflictException('Invalid workspace name');
    }

    const slug = `${baseSlug}-${randomUUID().slice(0, 8)}`;

    const result = await this.prisma.$transaction(async (tx) => {
      const workspace = await tx.workspace.create({
        data: {
          name: dto.name.trim(),
          slug,
          timezone: dto.timezone || 'UTC',
        },
      });

      // Create six default departments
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

      // Create workspace OWNER membership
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

  // List user's workspaces
  async findAll(userId: string) {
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

  // Get workspace details
  async findOne(userId: string, workspaceId: string) {
    const membership =
      await this.prisma.workspaceMember.findUnique({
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
      throw new NotFoundException('Workspace not found');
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

  // List workspace members
  async findMembers(userId: string, workspaceId: string) {
    const currentMembership =
      await this.prisma.workspaceMember.findUnique({
        where: {
          userId_workspaceId: {
            userId,
            workspaceId,
          },
        },
      });

    if (!currentMembership || currentMembership.status !== 'ACTIVE') {
      throw new NotFoundException('Workspace not found');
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

  // Add existing registered user to workspace
  async addMember(
    userId: string,
    workspaceId: string,
    dto: AddMemberDto,
  ) {
    const currentMembership =
      await this.prisma.workspaceMember.findUnique({
        where: {
          userId_workspaceId: {
            userId,
            workspaceId,
          },
        },
      });

    if (!currentMembership || currentMembership.status !== 'ACTIVE') {
      throw new NotFoundException('Workspace not found');
    }

    if (
      currentMembership.role !== 'OWNER' &&
      currentMembership.role !== 'ADMIN'
    ) {
      throw new ForbiddenException(
        'You do not have permission to add members',
      );
    }

    const email = dto.email.trim().toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new NotFoundException('Active user not found');
    }

    const existingMembership =
      await this.prisma.workspaceMember.findUnique({
        where: {
          userId_workspaceId: {
            userId: user.id,
            workspaceId,
          },
        },
      });

    if (existingMembership) {
      throw new ConflictException(
        'User is already a member of this workspace',
      );
    }

    const membership =
      await this.prisma.workspaceMember.create({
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

  // Remove member from workspace
  async removeMember(
    userId: string,
    workspaceId: string,
    memberId: string,
  ) {
    const currentMembership =
      await this.prisma.workspaceMember.findUnique({
        where: {
          userId_workspaceId: {
            userId,
            workspaceId,
          },
        },
      });

    if (!currentMembership || currentMembership.status !== 'ACTIVE') {
      throw new NotFoundException('Workspace not found');
    }

    if (
      currentMembership.role !== 'OWNER' &&
      currentMembership.role !== 'ADMIN'
    ) {
      throw new ForbiddenException(
        'You do not have permission to remove members',
      );
    }

    const targetMembership =
      await this.prisma.workspaceMember.findFirst({
        where: {
          id: memberId,
          workspaceId,
          status: 'ACTIVE',
        },
      });

    if (!targetMembership) {
      throw new NotFoundException('Member not found');
    }

    if (targetMembership.userId === userId) {
      throw new ForbiddenException('You cannot remove yourself');
    }

    if (targetMembership.role === 'OWNER') {
      throw new ForbiddenException(
        'Workspace owner cannot be removed',
      );
    }

    if (
      currentMembership.role === 'ADMIN' &&
      targetMembership.role === 'ADMIN'
    ) {
      throw new ForbiddenException(
        'Admins cannot remove other admins',
      );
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

  // Update workspace member role
  async updateMemberRole(
    userId: string,
    workspaceId: string,
    memberId: string,
    dto: UpdateMemberRoleDto,
  ) {
    const currentMembership =
      await this.prisma.workspaceMember.findUnique({
        where: {
          userId_workspaceId: {
            userId,
            workspaceId,
          },
        },
      });

    if (
      !currentMembership ||
      currentMembership.status !== 'ACTIVE'
    ) {
      throw new NotFoundException('Workspace not found');
    }

    if (
      currentMembership.role !== 'OWNER' &&
      currentMembership.role !== 'ADMIN'
    ) {
      throw new ForbiddenException(
        'You do not have permission to change member roles',
      );
    }

    const targetMembership =
      await this.prisma.workspaceMember.findFirst({
        where: {
          id: memberId,
          workspaceId,
          status: 'ACTIVE',
        },
      });

    if (!targetMembership) {
      throw new NotFoundException('Member not found');
    }

    if (targetMembership.role === 'OWNER') {
      throw new ForbiddenException(
        'Workspace owner role cannot be changed',
      );
    }

    if (targetMembership.userId === userId) {
      throw new ForbiddenException(
        'You cannot change your own role',
      );
    }

    if (
      currentMembership.role === 'ADMIN' &&
      targetMembership.role === 'ADMIN'
    ) {
      throw new ForbiddenException(
        'Admins cannot change another admin role',
      );
    }

    if (targetMembership.role === dto.role) {
      throw new ConflictException(
        `Member already has the ${dto.role} role`,
      );
    }

    const updatedMembership =
      await this.prisma.workspaceMember.update({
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
}
