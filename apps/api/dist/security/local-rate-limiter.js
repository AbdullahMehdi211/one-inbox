"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LocalRateLimiter = void 0;
class LocalRateLimiter {
    windowMs;
    maximumBuckets;
    buckets = new Map();
    constructor(windowMs, maximumBuckets = 10_000) {
        this.windowMs = windowMs;
        this.maximumBuckets = maximumBuckets;
    }
    consume(key, maximum, now = Date.now()) {
        let bucket = this.buckets.get(key);
        if (bucket && now - bucket.start >= this.windowMs) {
            this.buckets.delete(key);
            bucket = undefined;
        }
        if (bucket && bucket.count >= maximum)
            return false;
        if (!bucket)
            this.buckets.set(key, { start: now, count: 1 });
        else
            bucket.count++;
        if (this.buckets.size > this.maximumBuckets) {
            for (const [entry, value] of this.buckets)
                if (now - value.start >= this.windowMs)
                    this.buckets.delete(entry);
            while (this.buckets.size > this.maximumBuckets)
                this.buckets.delete(this.buckets.keys().next().value);
        }
        return true;
    }
}
exports.LocalRateLimiter = LocalRateLimiter;
//# sourceMappingURL=local-rate-limiter.js.map