
import {
  Controller,
  Get,
  Patch,
  Param,
  Body,
  Request,
  UseGuards,
} from '@nestjs/common';

import { DepartmentsService } from './departments.service';
import { UpdateDepartmentDto } from './dto/update-department.dto';
import { JwtAuthGuard } from '../auth/jwt-auth/jwt-auth.guard';

@Controller('workspaces/:workspaceId/departments')
@UseGuards(JwtAuthGuard)
export class DepartmentsController {
  constructor(
    private readonly departmentsService: DepartmentsService,
  ) {}

  // GET all departments
  @Get()
  findAll(
    @Request() req: { user: { id: string } },
    @Param('workspaceId') workspaceId: string,
  ) {
    return this.departmentsService.findAll(
      req.user.id,
      workspaceId,
    );
  }

  // GET department details
  @Get(':departmentId')
  findOne(
    @Request() req: { user: { id: string } },
    @Param('workspaceId') workspaceId: string,
    @Param('departmentId') departmentId: string,
  ) {
    return this.departmentsService.findOne(
      req.user.id,
      workspaceId,
      departmentId,
    );
  }

  // PATCH department status
  @Patch(':departmentId')
  update(
    @Request() req: { user: { id: string } },
    @Param('workspaceId') workspaceId: string,
    @Param('departmentId') departmentId: string,
    @Body() dto: UpdateDepartmentDto,
  ) {
    return this.departmentsService.update(
      req.user.id,
      workspaceId,
      departmentId,
      dto,
    );
  }
}
