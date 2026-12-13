const SENSITIVE_KEYS = new Set([
  "password",
  "passwordhash",
  "password_hash",
  "phone",
  "prn",
  "token",
  "jwt",
  "secret",
  "guardian",
  "localguardian",
]);

export function scrubSensitiveFields(
  meta: Record<string, unknown>,
): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      cleaned[key] = "[REDACTED]";
      continue;
    }
    if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      cleaned[key] = scrubSensitiveFields(value as Record<string, unknown>);
      continue;
    }
    cleaned[key] = value;
  }
  return cleaned;
}

export function logStructured(
  level: "info" | "warn" | "error",
  event: string,
  meta: Record<string, unknown> = {},
): void {
  const payload = JSON.stringify({
    level,
    event,
    timestamp: new Date().toISOString(),
    ...scrubSensitiveFields(meta),
  });
  if (level === "error") {
    process.stderr.write(`${payload}\n`);
  } else {
    process.stdout.write(`${payload}\n`);
  }
}
