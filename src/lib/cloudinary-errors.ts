export function redactCloudinaryApiKey(message: string): string {
  return message.replace(/(\bapi_key\s+)[^\s"']+/i, "$1[redacted]");
}
