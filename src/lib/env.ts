import { z } from "zod";

const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    DIRECT_URL: z.string().min(1, "DIRECT_URL is required"),
    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
    CLOUDINARY_URL: z.string().min(1, "CLOUDINARY_URL cannot be empty").optional(),
    CLOUDINARY_CLOUD_NAME: z.string().min(1, "CLOUDINARY_CLOUD_NAME cannot be empty").optional(),
    CLOUDINARY_API_KEY: z.string().min(1, "CLOUDINARY_API_KEY cannot be empty").optional(),
    CLOUDINARY_API_SECRET: z.string().min(1, "CLOUDINARY_API_SECRET cannot be empty").optional(),
    UPSTASH_REDIS_REST_URL: z.string().url("UPSTASH_REDIS_REST_URL must be a valid URL"),
    UPSTASH_REDIS_REST_TOKEN: z.string().min(1, "UPSTASH_REDIS_REST_TOKEN is required"),
    CRON_SECRET: z.string().min(16, "CRON_SECRET must be at least 16 characters"),
    SENTRY_DSN: z.string().optional().default(""),
    APP_TIMEZONE: z.string().default("Asia/Kolkata"),
    NEXT_PUBLIC_COLLEGE_NAME: z.string().default("R. C. Patel Institute of Technology"),
  })
  .superRefine((env, ctx) => {
    const hasCloudinaryUrl = Boolean(env.CLOUDINARY_URL);
    const hasIndividualCredentials =
      Boolean(env.CLOUDINARY_CLOUD_NAME) &&
      Boolean(env.CLOUDINARY_API_KEY) &&
      Boolean(env.CLOUDINARY_API_SECRET);

    if (!hasCloudinaryUrl && !hasIndividualCredentials) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["CLOUDINARY_URL"],
        message:
          "Set CLOUDINARY_URL or all of CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET",
      });
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function validateEnv(source: Record<string, string | undefined> = process.env): ServerEnv {
  const parsed = serverEnvSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment variables: ${issues}`);
  }
  return parsed.data;
}

let cachedEnv: ServerEnv | null = null;

export function getEnv(): ServerEnv {
  if (cachedEnv) {
    return cachedEnv;
  }
  if (process.env.SKIP_ENV_VALIDATION === "1") {
    cachedEnv = serverEnvSchema.parse({
      NODE_ENV: process.env.NODE_ENV ?? "production",
      DATABASE_URL: process.env.DATABASE_URL ?? "postgresql://user:password@localhost:5432/campx",
      DIRECT_URL: process.env.DIRECT_URL ?? "postgresql://user:password@localhost:5432/campx",
      JWT_SECRET: process.env.JWT_SECRET ?? "build-placeholder-jwt-secret-minimum-32-chars",
      CLOUDINARY_URL: process.env.CLOUDINARY_URL,
      CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME ?? "placeholder",
      CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY ?? "placeholder",
      CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET ?? "placeholder",
      UPSTASH_REDIS_REST_URL:
        process.env.UPSTASH_REDIS_REST_URL ?? "https://placeholder.upstash.io",
      UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN ?? "placeholder",
      CRON_SECRET: process.env.CRON_SECRET ?? "placeholder-cron-secret",
      SENTRY_DSN: process.env.SENTRY_DSN ?? "",
      APP_TIMEZONE: process.env.APP_TIMEZONE ?? "Asia/Kolkata",
      NEXT_PUBLIC_COLLEGE_NAME:
        process.env.NEXT_PUBLIC_COLLEGE_NAME ?? "R. C. Patel Institute of Technology",
    });
    return cachedEnv;
  }
  cachedEnv = validateEnv(process.env);
  return cachedEnv;
}
