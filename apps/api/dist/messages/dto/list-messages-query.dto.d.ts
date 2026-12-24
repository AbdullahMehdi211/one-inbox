import { MessageProcessingStatus, MessageSource, MessageStatus } from '@prisma/client';
export declare enum InboxView {
    ALL = "all",
    UNASSIGNED = "unassigned",
    MY_ASSIGNED = "my_assigned",
    NEEDS_REVIEW = "needs_review",
    CONFIRMED = "confirmed",
    FAILED_PROCESSING = "failed_processing"
}
export declare class ListMessagesQueryDto {
    search?: string;
    departmentId?: string;
    source?: MessageSource;
    status?: MessageStatus;
    processingStatus?: MessageProcessingStatus;
    assignedToId?: string;
    dateFrom?: string;
    dateTo?: string;
    minConfidence?: number;
    maxConfidence?: number;
    view?: InboxView;
    page: number;
    limit: number;
    sortBy: 'createdAt';
    sortOrder: 'asc' | 'desc';
}
