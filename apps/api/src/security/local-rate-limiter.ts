export class LocalRateLimiter {
  private readonly buckets = new Map<string, { start: number; count: number }>();

  constructor(private readonly windowMs: number, private readonly maximumBuckets = 10_000) {}

  consume(key: string, maximum: number, now = Date.now()): boolean {
    let bucket = this.buckets.get(key);
    if (bucket && now - bucket.start >= this.windowMs) {
      this.buckets.delete(key);
      bucket = undefined;
    }
    if (bucket && bucket.count >= maximum) return false;
    if (!bucket) this.buckets.set(key, { start: now, count: 1 });
    else bucket.count++;
    if (this.buckets.size > this.maximumBuckets) {
      for (const [entry, value] of this.buckets) if (now - value.start >= this.windowMs) this.buckets.delete(entry);
      while (this.buckets.size > this.maximumBuckets) this.buckets.delete(this.buckets.keys().next().value!);
    }
    return true;
  }
}
