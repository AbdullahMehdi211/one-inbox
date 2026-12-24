
import { IsBoolean } from 'class-validator';

export class UpdateDepartmentDto {
  @IsBoolean()
  isActive: boolean;
}
