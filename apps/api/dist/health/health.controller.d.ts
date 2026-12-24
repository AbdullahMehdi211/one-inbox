import { PrismaService } from '../prisma/prisma.service';
export declare class HealthController {
    private readonly prisma;
    constructor(prisma: PrismaService);
    live(): {
        status: string;
    };
    health(): {
        status: string;
    };
    ready(): Promise<{
        status: string;
        dependencies: {
            database: string;
            classification: string;
        };
    }>;
}
