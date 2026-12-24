
import {
  IsIn,
} from 'class-validator';

export class UpdateMemberRoleDto {
  @IsIn(['AGENT', 'ADMIN'], {
    message: 'Role must be AGENT or ADMIN',
  })
  role: 'AGENT' | 'ADMIN';
}
