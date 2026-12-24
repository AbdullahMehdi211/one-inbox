import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export enum MessageReviewAction {
  CONFIRM = 'CONFIRM',
  REJECT = 'REJECT',
}

export class ReviewMessageDto {
  @IsEnum(MessageReviewAction)
  action: MessageReviewAction;

  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reviewNote?: string;
}
