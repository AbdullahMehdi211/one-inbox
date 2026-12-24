import {
  IsString,
  MinLength,
  MaxLength,
  IsOptional,
  IsTimeZone,
} from 'class-validator';

export class CreateWorkspaceDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @IsOptional()
  @IsString()
  @IsTimeZone()
  timezone?: string;
}