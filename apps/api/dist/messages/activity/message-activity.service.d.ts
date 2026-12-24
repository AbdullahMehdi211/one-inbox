import { Prisma } from '@prisma/client';
export declare class MessageActivityService {
    record(tx: Prisma.TransactionClient, activity: {
        workspaceId: string;
        messageId: string;
        performedById: string | null;
        action: Prisma.MessageActivityCreateInput['action'];
        description: string;
        metadata?: Prisma.InputJsonValue;
    }): Prisma.Prisma__MessageActivityClient<{
        id: string;
        createdAt: Date;
        workspaceId: string;
        description: string;
        action: import("@prisma/client").$Enums.MessageActivityAction;
        metadata: Prisma.JsonValue | null;
        messageId: string;
        performedById: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs, Prisma.PrismaClientOptions>;
}
