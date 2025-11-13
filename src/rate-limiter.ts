import { Logger } from './logger';

export class RateLimiter {
  private requestsPerMinute: number;
  private delayMs: number;
  private lastRequestTime: number = 0;
  private logger: Logger;
  private retryOnRateLimit: boolean;

  constructor(requestsPerMinute: number = 600, retryOnRateLimit: boolean = true, logger: Logger) {
    this.requestsPerMinute = requestsPerMinute;
    this.delayMs = Math.ceil(60000 / requestsPerMinute); // Convert to milliseconds between requests
    this.logger = logger;
    this.retryOnRateLimit = retryOnRateLimit;
  }

  async waitForNextRequest(): Promise<void> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;

    if (timeSinceLastRequest < this.delayMs) {
      const waitTime = this.delayMs - timeSinceLastRequest;
      await this.delay(waitTime);
    }

    this.lastRequestTime = Date.now();
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async executeWithRetry<T>(
    fn: () => Promise<T>,
    maxRetries: number = 8,
    context?: string
  ): Promise<T> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        await this.waitForNextRequest();
        return await fn();
      } catch (error: any) {
        lastError = error;

        // Check if it's a rate limit error
        const isRateLimit =
          error.message?.includes('429') ||
          error.message?.includes('rate_limit_exceeded') ||
          error.message?.includes('Rate limit exceeded');

        if (isRateLimit && this.retryOnRateLimit && attempt < maxRetries) {
          // Extended exponential backoff with longer wait times:
          // Attempt 1: 5s, 2: 10s, 3: 15s, 4: 20s, 5: 30s, 6: 30s, 7: 30s, 8: 60s
          let backoffMs: number;
          if (attempt === 1) {
            backoffMs = 5000; // 5 seconds
          } else if (attempt === 2) {
            backoffMs = 10000; // 10 seconds
          } else if (attempt === 3) {
            backoffMs = 15000; // 15 seconds
          } else if (attempt === 4) {
            backoffMs = 20000; // 20 seconds
          } else if (attempt === 5) {
            backoffMs = 30000; // 30 seconds
          } else if (attempt === 6) {
            backoffMs = 30000; // 30 seconds
          } else if (attempt === 7) {
            backoffMs = 30000; // 30 seconds
          } else {
            backoffMs = 60000; // 60 seconds
          }

          const waitSeconds = Math.ceil(backoffMs / 1000);

          this.logger.warn(
            `Rate limit hit${context ? ` for ${context}` : ''}. ` +
            `Retrying in ${waitSeconds}s (attempt ${attempt}/${maxRetries})...`
          );

          await this.delay(backoffMs);
          continue;
        }

        // If not a rate limit error or retries exhausted, throw
        throw error;
      }
    }

    throw lastError;
  }

  getDelayMs(): number {
    return this.delayMs;
  }

  getRequestsPerMinute(): number {
    return this.requestsPerMinute;
  }
}
