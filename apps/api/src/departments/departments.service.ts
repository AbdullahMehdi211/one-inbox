
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { UpdateDepartmentDto } from './dto/update-department.dto';

@Injectable()
export class DepartmentsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // Verify active workspace membership
  private async getMembership(
    userId: string,
    workspaceId: string,
  ) {
    const membership =
      await this.prisma.workspaceMember.findUnique({
        where: {
          userId_workspaceId: {
            userId,
            workspaceId,
          },
        },
      });

    if (!membership || membership.status !== 'ACTIVE') {
      throw new NotFoundException('Workspace not found');
    }

    return membership;
  }

  // List all departments in a workspace
  async findAll(userId: string, workspaceId: string) {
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

  // Get department details
  async findOne(
    userId: string,
    workspaceId: string,
    departmentId: string,
  ) {
    await this.getMembership(userId, workspaceId);

    const department =
      await this.prisma.department.findFirst({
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
      throw new NotFoundException('Department not found');
    }

    return department;
  }

  // Activate or deactivate a department
  async update(
    userId: string,
    workspaceId: string,
    departmentId: string,
    dto: UpdateDepartmentDto,
  ) {
    const membership = await this.getMembership(
      userId,
      workspaceId,
    );

    if (
      membership.role !== 'OWNER' &&
      membership.role !== 'ADMIN'
    ) {
      throw new ForbiddenException(
        'Only workspace owners and admins can manage departments',
      );
    }

    const department =
      await this.prisma.department.findFirst({
        where: {
          id: departmentId,
          workspaceId,
        },
      });

    if (!department) {
      throw new NotFoundException('Department not found');
    }

    if (department.isActive === dto.isActive) {
      return {
        message: `Department is already ${dto.isActive ? 'active' : 'inactive'}`,
        department,
      };
    }

    const updatedDepartment =
      await this.prisma.department.update({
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
}
