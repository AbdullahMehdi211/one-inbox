import { DepartmentsService } from './departments.service';
import { UpdateDepartmentDto } from './dto/update-department.dto';
export declare class DepartmentsController {
    private readonly departmentsService;
    constructor(departmentsService: DepartmentsService);
    findAll(req: {
        user: {
            id: string;
        };
    }, workspaceId: string): Promise<{
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        workspaceId: string;
        isActive: boolean;
        description: string | null;
    }[]>;
    findOne(req: {
        user: {
            id: string;
        };
    }, workspaceId: string, departmentId: string): Promise<{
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
    update(req: {
        user: {
            id: string;
        };
    }, workspaceId: string, departmentId: string, dto: UpdateDepartmentDto): Promise<{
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
