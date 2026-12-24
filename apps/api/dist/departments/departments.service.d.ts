import { PrismaService } from '../prisma/prisma.service';
import { UpdateDepartmentDto } from './dto/update-department.dto';
export declare class DepartmentsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    private getMembership;
    findAll(userId: string, workspaceId: string): Promise<{
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        workspaceId: string;
        isActive: boolean;
        description: string | null;
    }[]>;
    findOne(userId: string, workspaceId: string, departmentId: string): Promise<{
        _count: {
            messages: number;
        };
    } & {
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        workspaceId: string;
        isActive: boolean;
        description: string | null;
    }>;
    update(userId: string, workspaceId: string, departmentId: string, dto: UpdateDepartmentDto): Promise<{
        message: string;
        department: {
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            workspaceId: string;
            isActive: boolean;
            description: string | null;
        };
    }>;
}
