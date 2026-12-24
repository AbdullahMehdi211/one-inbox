export declare class LocalRateLimiter {
    private readonly windowMs;
    private readonly maximumBuckets;
    private readonly buckets;
    constructor(windowMs: number, maximumBuckets?: number);
    consume(key: string, maximum: number, now?: number): boolean;
}
