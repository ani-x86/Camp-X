export type ErrorCode =
  | "VALIDATION"
  | "INVALID_CREDENTIALS"
  | "WEAK_PASSWORD"
  | "LOCKED"
  | "RATE_LIMITED"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "ALREADY_GRABBED"
  | "GRAB_LIMIT"
  | "OWN_LISTING"
  | "INVALID_TRANSITION"
  | "INTERNAL";

export interface Ok<T> {
  ok: true;
  data: T;
}

export interface Err {
  ok: false;
  error: {
    code: ErrorCode;
    message: string;
    fields?: Record<string, string>;
  };
}

export type ActionResult<T> = Ok<T> | Err;

export function ok<T>(data: T): Ok<T> {
  return { ok: true, data };
}

export function err(
  code: ErrorCode,
  message: string,
  fields?: Record<string, string>,
): Err {
  return {
    ok: false,
    error: fields ? { code, message, fields } : { code, message },
  };
}
