import { Controller, Get, Param, ParseUUIDPipe, Post, Query, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth/jwt-auth.guard';
import { ProcessingJobsService } from './processing-jobs.service';
import { ListFailedProcessingQueryDto } from './list-failed-processing-query.dto';

@Controller('workspaces/:workspaceId')
@UseGuards(JwtAuthGuard)
export class ProcessingController {
  constructor(private readonly processing: ProcessingJobsService) {}

  @Get('messages/:messageId/processing')
  status(@Request() request: { user: { id: string } }, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('messageId', ParseUUIDPipe) messageId: string) {
    return this.processing.status(request.user.id, workspaceId, messageId);
  }

  @Get('processing/failed')
  failed(@Request() request: { user: { id: string } }, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Query() query: ListFailedProcessingQueryDto) {
    return this.processing.failed(request.user.id, workspaceId, query);
  }

  @Post('messages/:messageId/processing/retry')
  retry(@Request() request: { user: { id: string } }, @Param('workspaceId', ParseUUIDPipe) workspaceId: string, @Param('messageId', ParseUUIDPipe) messageId: string) {
    return this.processing.retry(request.user.id, workspaceId, messageId);
  }
}
