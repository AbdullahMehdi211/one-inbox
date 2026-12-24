import { IsDefined, IsOptional, IsUUID } from 'class-validator';

export class AssignMessageDto {
  @IsDefined()
  @IsOptional()
  @IsUUID()
  assignedToId: string | null;
}
