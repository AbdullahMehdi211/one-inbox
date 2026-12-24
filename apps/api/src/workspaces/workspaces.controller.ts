
import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Request,
  Param,
  Delete,
  Patch,
} from '@nestjs/common';

import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
import { WorkspacesService } from './workspaces.service';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { AddMemberDto } from './dto/add-member.dto';
import { JwtAuthGuard } from '../auth/jwt-auth/jwt-auth.guard';

@Controller('workspaces')
@UseGuards(JwtAuthGuard)
export class WorkspacesController {
  constructor(
    private readonly workspacesService: WorkspacesService,
  ) {}

  @Get()
  findAll(
    @Request() req: { user: { id: string } },
  ) {
    return this.workspacesService.findAll(req.user.id);
  }

  @Get(':workspaceId/members')
  findMembers(
    @Request() req: { user: { id: string } },
    @Param('workspaceId') workspaceId: string,
  ) {
    return this.workspacesService.findMembers(
      req.user.id,
      workspaceId,
    );
  }

  @Post(':workspaceId/members')
  addMember(
    @Request() req: { user: { id: string } },
    @Param('workspaceId') workspaceId: string,
    @Body() dto: AddMemberDto,
  ) {
    return this.workspacesService.addMember(
      req.user.id,
      workspaceId,
      dto,
    );
  }

  @Get(':workspaceId')
  findOne(
    @Request() req: { user: { id: string } },
    @Param('workspaceId') workspaceId: string,
  ) {
    return this.workspacesService.findOne(
      req.user.id,
      workspaceId,
    );
  }

  @Delete(':workspaceId/members/:memberId')
  removeMember(
    @Request() req: { user: { id: string } },
    @Param('workspaceId') workspaceId: string,
    @Param('memberId') memberId: string,
  ) {
    return this.workspacesService.removeMember(
      req.user.id,
      workspaceId,
      memberId,
    );
  }

  @Post()
  create(
    @Request() req: { user: { id: string } },
    @Body() dto: CreateWorkspaceDto,
  ) {
    return this.workspacesService.create(
      req.user.id,
      dto,
    );
  }

  @Patch(':workspaceId/members/:memberId/role')
  updateMemberRole(
    @Request() req: { user: { id: string } },
    @Param('workspaceId') workspaceId: string,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.workspacesService.updateMemberRole(
      req.user.id,
      workspaceId,
      memberId,
      dto,
    );
  }

}
