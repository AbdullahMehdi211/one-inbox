import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

@Injectable()
export class MessageActivityService {
  record(
    tx: Prisma.TransactionClient,
    activity: {
      workspaceId: string;
      messageId: string;
      performedById: string | null;
      action: Prisma.MessageActivityCreateInput['action'];
      description: string;
      metadata?: Prisma.InputJsonValue;
    },
  ) {
    return tx.messageActivity.create({ data: activity });
  }
}
