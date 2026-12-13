import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

interface RateLimitResult {
  allowed: boolean;
  resetAtMs: number;
}

let loginIpLimiter: Ratelimit | null = null;
let loginPrnLimiter: Ratelimit | null = null;
let uploadSignLimiter: Ratelimit | null = null;
let grabLimiter: Ratelimit | null = null;
let reportLimiter: Ratelimit | null = null;

function isConfiguredUpstash(): boolean {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    return false;
  }
  if (url.includes("your-instance") || url.includes("placeholder") || url.includes("ci.upstash")) {
    return false;
  }
  return true;
}

function getLimiters(): { ipLimiter: Ratelimit; prnLimiter: Ratelimit } | null {
  if (!isConfiguredUpstash()) {
    return null;
  }
  if (!loginIpLimiter || !loginPrnLimiter) {
    const redis = Redis.fromEnv();
    loginIpLimiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(15, "15 m"),
      prefix: "campx:rl:login:ip",
    });
    loginPrnLimiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(10, "15 m"),
      prefix: "campx:rl:login:prn",
    });
  }
  return { ipLimiter: loginIpLimiter, prnLimiter: loginPrnLimiter };
}

export async function checkLoginRateLimit(ip: string, prn: string): Promise<RateLimitResult> {
  const limiters = getLimiters();
  if (!limiters) {
    return { allowed: true, resetAtMs: Date.now() };
  }
  const [ipRes, prnRes] = await Promise.all([
    limiters.ipLimiter.limit(ip),
    limiters.prnLimiter.limit(prn),
  ]);
  if (!ipRes.success || !prnRes.success) {
    return {
      allowed: false,
      resetAtMs: Math.max(ipRes.reset, prnRes.reset),
    };
  }
  return { allowed: true, resetAtMs: Date.now() };
}

export async function checkUploadSignRateLimit(userId: string): Promise<RateLimitResult> {
  if (!isConfiguredUpstash()) {
    return { allowed: true, resetAtMs: Date.now() };
  }
  if (!uploadSignLimiter) {
    uploadSignLimiter = new Ratelimit({
      redis: Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(30, "15 m"),
      prefix: "campx:rl:upload-sign",
    });
  }
  const res = await uploadSignLimiter.limit(userId);
  return { allowed: res.success, resetAtMs: res.reset };
}

export async function checkGrabRateLimit(userId: string): Promise<RateLimitResult> {
  if (!isConfiguredUpstash()) {
    return { allowed: true, resetAtMs: Date.now() };
  }
  if (!grabLimiter) {
    grabLimiter = new Ratelimit({
      redis: Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(20, "5 m"),
      prefix: "campx:rl:grab",
    });
  }
  const res = await grabLimiter.limit(userId);
  return { allowed: res.success, resetAtMs: res.reset };
}

export async function checkReportRateLimit(userId: string): Promise<RateLimitResult> {
  if (!isConfiguredUpstash()) {
    return { allowed: true, resetAtMs: Date.now() };
  }
  if (!reportLimiter) {
    reportLimiter = new Ratelimit({
      redis: Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(10, "15 m"),
      prefix: "campx:rl:report",
    });
  }
  const res = await reportLimiter.limit(userId);
  return { allowed: res.success, resetAtMs: res.reset };
}
