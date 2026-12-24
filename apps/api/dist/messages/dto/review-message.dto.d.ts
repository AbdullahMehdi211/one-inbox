export declare enum MessageReviewAction {
    CONFIRM = "CONFIRM",
    REJECT = "REJECT"
}
export declare class ReviewMessageDto {
    action: MessageReviewAction;
    departmentId?: string;
    reviewNote?: string;
}
